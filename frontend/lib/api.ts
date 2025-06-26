/**
 * API service for communicating with the Python poker backend
 */

import { CONFIG } from './config'

const API_BASE_URL = CONFIG.API_BASE_URL

export interface Card {
  suit: "hearts" | "diamonds" | "clubs" | "spades"
  rank: string
  value: number
}

export interface HandRanking {
  rank: number
  name: string
  cards: Card[]
  score: number
}

export interface Player {
  id: string
  name: string
  chips: number
  cards: Card[]
  position: number
  is_bot: boolean
  play_style?: "tight-passive" | "loose-passive" | "tight-aggressive" | "loose-aggressive" | "gto-pro"
  current_bet: number
  has_acted: boolean
  is_folded: boolean
  is_all_in: boolean
  total_bet_this_round: number
  hand_strength?: HandRanking
}

export interface GameState {
  id: string
  phase: "preflop" | "flop" | "turn" | "river" | "showdown"
  players: Player[]
  community_cards: Card[]
  pot: number
  current_bet: number
  min_raise: number
  dealer_position: number
  small_blind_position: number
  big_blind_position: number
  current_player_index: number
  action_history: GameAction[]
  hand_number: number
  is_hand_complete: boolean
  winners: Player[]
  small_blind: number
  big_blind: number
}

export interface GameAction {
  player_id: string
  action: "fold" | "call" | "raise" | "check" | "all-in"
  amount?: number
  timestamp: string
  game_phase: string
}

export interface CreateGameRequest {
  small_blind?: number
  big_blind?: number
  max_players?: number
}

export interface JoinGameRequest {
  player_name: string
  chips?: number
  is_bot?: boolean
  play_style?: "tight-passive" | "loose-passive" | "tight-aggressive" | "loose-aggressive" | "gto-pro"
}

export interface PlayerActionRequest {
  action: "fold" | "call" | "raise" | "check" | "all-in"
  amount?: number
}

export interface ApiResponse<T = any> {
  success: boolean
  message: string
  game_state?: T
  error?: string
}

export interface ValidActionsResponse {
  valid_actions: string[]
  can_act: boolean
  call_amount: number
  min_raise: number
}

class PokerAPI {
  private baseUrl: string
  private wsConnections: Map<string, WebSocket> = new Map()

  constructor() {
    this.baseUrl = API_BASE_URL
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`
    
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    return await response.json()
  }

  // Game Management
  async createGame(config: CreateGameRequest = {}): Promise<ApiResponse<GameState>> {
    return this.request<GameState>('/games', {
      method: 'POST',
      body: JSON.stringify(config),
    })
  }

  async joinGame(gameId: string, playerData: JoinGameRequest): Promise<ApiResponse<GameState>> {
    return this.request<GameState>(`/games/${gameId}/join`, {
      method: 'POST',
      body: JSON.stringify(playerData),
    })
  }

  async startHand(gameId: string): Promise<ApiResponse<GameState>> {
    return this.request<GameState>(`/games/${gameId}/start`, {
      method: 'POST',
    })
  }

  async getGameState(gameId: string): Promise<ApiResponse<GameState>> {
    return this.request<GameState>(`/games/${gameId}`)
  }

  // Player Actions
  async playerAction(
    gameId: string,
    playerId: string,
    action: PlayerActionRequest
  ): Promise<ApiResponse<GameState>> {
    return this.request<GameState>(`/games/${gameId}/action/${playerId}`, {
      method: 'POST',
      body: JSON.stringify(action),
    })
  }

  async getValidActions(gameId: string, playerId: string): Promise<ValidActionsResponse> {
    const response = await fetch(`${this.baseUrl}/games/${gameId}/player/${playerId}/actions`)
    return await response.json()
  }

  // WebSocket Connection
  connectToGame(gameId: string, onMessage: (data: any) => void): WebSocket {
    const wsUrl = `${CONFIG.WS_BASE_URL}/ws/${gameId}`
    const ws = new WebSocket(wsUrl)

    ws.onopen = () => {
      console.log(`Connected to game ${gameId}`)
    }

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        onMessage(data)
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error)
      }
    }

    ws.onclose = () => {
      console.log(`Disconnected from game ${gameId}`)
      this.wsConnections.delete(gameId)
    }

    ws.onerror = (error) => {
      console.error('WebSocket error:', error)
    }

    this.wsConnections.set(gameId, ws)
    return ws
  }

  disconnectFromGame(gameId: string): void {
    const ws = this.wsConnections.get(gameId)
    if (ws) {
      ws.close()
      this.wsConnections.delete(gameId)
    }
  }

  // Utility Methods
  formatCurrency(amount: number): string {
    return `$${amount.toLocaleString()}`
  }

  getPlayerByPosition(gameState: GameState, position: number): Player | undefined {
    return gameState.players.find(p => p.position === position)
  }

  getCurrentPlayer(gameState: GameState): Player | undefined {
    return gameState.players[gameState.current_player_index]
  }

  getHumanPlayer(gameState: GameState): Player | undefined {
    return gameState.players.find(p => !p.is_bot)
  }

  isPlayerTurn(gameState: GameState, playerId: string): boolean {
    const currentPlayer = this.getCurrentPlayer(gameState)
    return currentPlayer?.id === playerId
  }

  canPlayerAct(player: Player): boolean {
    return !player.is_folded && !player.is_all_in
  }
}

// Create singleton instance
export const pokerAPI = new PokerAPI()

// Export helper functions
export const {
  formatCurrency,
  getPlayerByPosition,
  getCurrentPlayer,
  getHumanPlayer,
  isPlayerTurn,
  canPlayerAct,
} = pokerAPI 