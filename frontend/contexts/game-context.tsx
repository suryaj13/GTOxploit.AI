"use client"

import type React from "react"
import { createContext, useContext, useReducer, useEffect, useCallback, type ReactNode } from "react"
import { pokerAPI, type GameState as APIGameState, type Player as APIPlayer, type Card } from "@/lib/api"

export type PlayStyle = "tight-passive" | "loose-passive" | "tight-aggressive" | "loose-aggressive" | "gto-pro"

export interface Player {
  id: string
  name: string
  chips: number
  cards: Card[]
  position: number
  isBot: boolean
  playStyle?: PlayStyle
  currentBet: number
  hasActed: boolean
  isFolded: boolean
  isAllIn: boolean
}

export interface GameState {
  gameId?: string
  gameStarted: boolean
  players: Player[]
  communityCards: Card[]
  pot: number
  currentBet: number
  dealerPosition: number
  currentPlayer: number
  gamePhase: "preflop" | "flop" | "turn" | "river" | "showdown"
  handHistory: any[]
  aiAssistantEnabled: boolean
  isLoading: boolean
  error?: string
  humanPlayerId?: string
  minRaise: number
  handNumber: number
  isHandComplete: boolean
}

type GameAction =
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | undefined }
  | { type: "SET_GAME_STATE"; payload: APIGameState }
  | { type: "SET_GAME_ID"; payload: string }
  | { type: "SET_HUMAN_PLAYER_ID"; payload: string }
  | { type: "TOGGLE_AI_ASSISTANT" }
  | { type: "RESET_GAME" }

const initialState: GameState = {
  gameStarted: false,
  players: [],
  communityCards: [],
  pot: 0,
  currentBet: 0,
  dealerPosition: 0,
  currentPlayer: 0,
  gamePhase: "preflop",
  handHistory: [],
  aiAssistantEnabled: true,
  isLoading: false,
  minRaise: 0,
  handNumber: 1,
  isHandComplete: false,
}

// Convert API types to frontend types
function convertAPIPlayer(apiPlayer: APIPlayer): Player {
  return {
    id: apiPlayer.id,
    name: apiPlayer.name,
    chips: apiPlayer.chips,
    cards: apiPlayer.cards,
    position: apiPlayer.position,
    isBot: apiPlayer.is_bot,
    playStyle: apiPlayer.play_style,
    currentBet: apiPlayer.current_bet,
    hasActed: apiPlayer.has_acted,
    isFolded: apiPlayer.is_folded,
    isAllIn: apiPlayer.is_all_in,
  }
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, isLoading: action.payload }

    case "SET_ERROR":
      return { ...state, error: action.payload, isLoading: false }

    case "SET_GAME_ID":
      return { ...state, gameId: action.payload }

    case "SET_HUMAN_PLAYER_ID":
      return { ...state, humanPlayerId: action.payload }

    case "SET_GAME_STATE":
      const apiGameState = action.payload
      // Game is considered "started" when there are players AND a hand is in progress
      const hasPlayers = apiGameState.players.length > 0
      const hasHumanPlayer = apiGameState.players.some(p => !p.is_bot)
      const gameActuallyStarted = hasPlayers && hasHumanPlayer && (apiGameState.players.some(p => p.cards.length > 0) || apiGameState.community_cards.length > 0)
      
      return {
        ...state,
        gameStarted: gameActuallyStarted,
        players: apiGameState.players.map(convertAPIPlayer),
        communityCards: apiGameState.community_cards,
        pot: apiGameState.pot,
        currentBet: apiGameState.current_bet,
        minRaise: apiGameState.min_raise,
        dealerPosition: apiGameState.dealer_position,
        currentPlayer: apiGameState.current_player_index,
        gamePhase: apiGameState.phase,
        handNumber: apiGameState.hand_number,
        isHandComplete: apiGameState.is_hand_complete,
        isLoading: false,
        error: undefined,
      }

    case "TOGGLE_AI_ASSISTANT":
      return { ...state, aiAssistantEnabled: !state.aiAssistantEnabled }

    case "RESET_GAME":
      return { ...initialState, aiAssistantEnabled: state.aiAssistantEnabled }

    default:
      return state
  }
}

const GameContext = createContext<{
  gameState: GameState
  dispatch: React.Dispatch<GameAction>
  createGame: () => Promise<void>
  joinGame: (gameId: string, playerName: string) => Promise<void>
  addBot: (playStyle: PlayStyle) => Promise<void>
  startHand: () => Promise<void>
  playerAction: (action: "fold" | "call" | "raise" | "check" | "all-in", amount?: number) => Promise<void>
  getValidActions: () => Promise<string[]>
  refreshGameState: () => Promise<void>
} | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, dispatch] = useReducer(gameReducer, initialState)

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (gameState.gameId) {
      const ws = pokerAPI.connectToGame(gameState.gameId, (data) => {
        console.log('WebSocket message:', data)
        // Handle real-time updates here
        if (data.type === 'game_state_update') {
          refreshGameState()
        }
      })

      return () => {
        pokerAPI.disconnectFromGame(gameState.gameId!)
      }
    }
  }, [gameState.gameId])

  const createGame = useCallback(async () => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      
      const response = await pokerAPI.createGame({
        small_blind: 5,
        big_blind: 10,
        max_players: 6
      })

      if (response.success && response.game_state) {
        dispatch({ type: "SET_GAME_ID", payload: response.game_state.id })
        dispatch({ type: "SET_GAME_STATE", payload: response.game_state })
        return response.game_state.id
      } else {
        throw new Error(response.error || 'Failed to create game')
      }
    } catch (error) {
      console.error('Failed to create game:', error)
      dispatch({ type: "SET_ERROR", payload: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  }, [])

  const joinGame = useCallback(async (gameId: string, playerName: string) => {
    try {
      dispatch({ type: "SET_LOADING", payload: true })
      
      const response = await pokerAPI.joinGame(gameId, {
        player_name: playerName,
        chips: 1000,
        is_bot: false
      })

      if (response.success && response.game_state) {
        dispatch({ type: "SET_GAME_ID", payload: gameId })
        dispatch({ type: "SET_GAME_STATE", payload: response.game_state })
        
        // Find the human player ID
        const humanPlayer = response.game_state.players.find(p => !p.is_bot)
        if (humanPlayer) {
          dispatch({ type: "SET_HUMAN_PLAYER_ID", payload: humanPlayer.id })
        }
      } else {
        throw new Error(response.error || 'Failed to join game')
      }
    } catch (error) {
      console.error('Failed to join game:', error)
      dispatch({ type: "SET_ERROR", payload: error instanceof Error ? error.message : 'Unknown error' })
    }
  }, [])

  const addBot = useCallback(async (playStyle: PlayStyle) => {
    if (!gameState.gameId) return

    try {
      dispatch({ type: "SET_LOADING", payload: true })
      
      const response = await pokerAPI.joinGame(gameState.gameId, {
        player_name: `Bot ${gameState.players.length}`,
        chips: 1000,
        is_bot: true,
        play_style: playStyle
      })

      if (response.success && response.game_state) {
        dispatch({ type: "SET_GAME_STATE", payload: response.game_state })
      } else {
        throw new Error(response.error || 'Failed to add bot')
      }
    } catch (error) {
      console.error('Failed to add bot:', error)
      dispatch({ type: "SET_ERROR", payload: error instanceof Error ? error.message : 'Unknown error' })
    }
  }, [gameState.gameId, gameState.players.length])

  const startHand = useCallback(async () => {
    if (!gameState.gameId) return

    try {
      dispatch({ type: "SET_LOADING", payload: true })
      
      const response = await pokerAPI.startHand(gameState.gameId)

      if (response.success && response.game_state) {
        dispatch({ type: "SET_GAME_STATE", payload: response.game_state })
      } else {
        throw new Error(response.error || 'Failed to start hand')
      }
    } catch (error) {
      console.error('Failed to start hand:', error)
      dispatch({ type: "SET_ERROR", payload: error instanceof Error ? error.message : 'Unknown error' })
    }
  }, [gameState.gameId])

  const playerAction = useCallback(async (action: "fold" | "call" | "raise" | "check" | "all-in", amount?: number) => {
    if (!gameState.gameId || !gameState.humanPlayerId) return

    try {
      dispatch({ type: "SET_LOADING", payload: true })
      
      const response = await pokerAPI.playerAction(gameState.gameId, gameState.humanPlayerId, {
        action,
        amount
      })

      if (response.success && response.game_state) {
        dispatch({ type: "SET_GAME_STATE", payload: response.game_state })
      } else {
        throw new Error(response.error || 'Failed to perform action')
      }
    } catch (error) {
      console.error('Failed to perform action:', error)
      dispatch({ type: "SET_ERROR", payload: error instanceof Error ? error.message : 'Unknown error' })
    }
  }, [gameState.gameId, gameState.humanPlayerId])

  const getValidActions = useCallback(async (): Promise<string[]> => {
    if (!gameState.gameId || !gameState.humanPlayerId) return []

    try {
      const response = await pokerAPI.getValidActions(gameState.gameId, gameState.humanPlayerId)
      return response.valid_actions
    } catch (error) {
      console.error('Failed to get valid actions:', error)
      return []
    }
  }, [gameState.gameId, gameState.humanPlayerId])

  const refreshGameState = useCallback(async () => {
    if (!gameState.gameId) return

    try {
      const response = await pokerAPI.getGameState(gameState.gameId)
      
      if (response.success && response.game_state) {
        dispatch({ type: "SET_GAME_STATE", payload: response.game_state })
      }
    } catch (error) {
      console.error('Failed to refresh game state:', error)
    }
  }, [gameState.gameId])

  return (
    <GameContext.Provider 
      value={{ 
        gameState, 
        dispatch, 
        createGame, 
        joinGame, 
        addBot, 
        startHand, 
        playerAction, 
        getValidActions,
        refreshGameState 
      }}
    >
      {children}
    </GameContext.Provider>
  )
}

export function useGame() {
  const context = useContext(GameContext)
  if (!context) {
    throw new Error("useGame must be used within a GameProvider")
  }
  return context
}
