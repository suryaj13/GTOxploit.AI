"use client"

import type React from "react"

import { createContext, useContext, useReducer, type ReactNode } from "react"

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

export interface Card {
  suit: "hearts" | "diamonds" | "clubs" | "spades"
  rank: string
  value: number
}

export interface GameState {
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
}

type GameAction =
  | { type: "START_GAME"; payload: { numBots: number; botStyles: PlayStyle[] } }
  | { type: "DEAL_CARDS" }
  | {
      type: "PLAYER_ACTION"
      payload: { playerId: string; action: "fold" | "call" | "raise" | "check"; amount?: number }
    }
  | { type: "NEXT_PHASE" }
  | { type: "RESET_GAME" }
  | { type: "TOGGLE_AI_ASSISTANT" }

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
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "START_GAME":
      const { numBots, botStyles } = action.payload
      const players: Player[] = [
        {
          id: "human",
          name: "You",
          chips: 1000,
          cards: [],
          position: 0,
          isBot: false,
          currentBet: 0,
          hasActed: false,
          isFolded: false,
          isAllIn: false,
        },
      ]

      for (let i = 0; i < numBots; i++) {
        players.push({
          id: `bot-${i}`,
          name: `Bot ${i + 1}`,
          chips: 1000,
          cards: [],
          position: i + 1,
          isBot: true,
          playStyle: botStyles[i] || "tight-aggressive",
          currentBet: 0,
          hasActed: false,
          isFolded: false,
          isAllIn: false,
        })
      }

      return {
        ...state,
        gameStarted: true,
        players,
        pot: 0,
        currentBet: 10, // Big blind
        gamePhase: "preflop",
      }

    case "PLAYER_ACTION":
      // Handle player actions (fold, call, raise, etc.)
      return state

    case "NEXT_PHASE":
      const phases: GameState["gamePhase"][] = ["preflop", "flop", "turn", "river", "showdown"]
      const currentIndex = phases.indexOf(state.gamePhase)
      const nextPhase = phases[currentIndex + 1] || "preflop"

      return {
        ...state,
        gamePhase: nextPhase,
        communityCards:
          nextPhase === "flop"
            ? generateCommunityCards(3)
            : nextPhase === "turn"
              ? [...state.communityCards, ...generateCommunityCards(1)]
              : nextPhase === "river"
                ? [...state.communityCards, ...generateCommunityCards(1)]
                : state.communityCards,
      }

    case "TOGGLE_AI_ASSISTANT":
      return {
        ...state,
        aiAssistantEnabled: !state.aiAssistantEnabled,
      }

    default:
      return state
  }
}

function generateCommunityCards(count: number): Card[] {
  const suits: Card["suit"][] = ["hearts", "diamonds", "clubs", "spades"]
  const ranks = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]
  const cards: Card[] = []

  for (let i = 0; i < count; i++) {
    const suit = suits[Math.floor(Math.random() * suits.length)]
    const rank = ranks[Math.floor(Math.random() * ranks.length)]
    cards.push({
      suit,
      rank,
      value: ranks.indexOf(rank) + 2,
    })
  }

  return cards
}

const GameContext = createContext<{
  gameState: GameState
  dispatch: React.Dispatch<GameAction>
  startGame: (numBots: number, botStyles: PlayStyle[]) => void
} | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, dispatch] = useReducer(gameReducer, initialState)

  const startGame = (numBots: number, botStyles: PlayStyle[]) => {
    dispatch({ type: "START_GAME", payload: { numBots, botStyles } })
  }

  return <GameContext.Provider value={{ gameState, dispatch, startGame }}>{children}</GameContext.Provider>
}

export function useGame() {
  const context = useContext(GameContext)
  if (!context) {
    throw new Error("useGame must be used within a GameProvider")
  }
  return context
}
