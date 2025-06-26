import type { Player, PlayStyle, Card, GameState } from "@/contexts/game-context"
import { pokerEngine, type HandRanking } from "./poker-engine"

export interface BotAction {
  action: "fold" | "call" | "raise" | "check"
  amount?: number
  reasoning?: string
}

export class BotAI {
  private getHumanPlayerChips(gameState: GameState): number {
    const humanPlayer = gameState.players.find(p => !p.isBot)
    return humanPlayer?.chips || 1000
  }

  private calculateHandStrength(playerCards: Card[], communityCards: Card[]): number {
    if (playerCards.length === 0) return 0
    
    const handRanking = pokerEngine.evaluateHand(playerCards, communityCards)
    
    // Convert hand ranking to strength (0-1)
    const rankStrengths = {
      10: 1.0,    // Royal Flush
      9: 0.95,    // Straight Flush
      8: 0.9,     // Four of a Kind
      7: 0.85,    // Full House
      6: 0.8,     // Flush
      5: 0.7,     // Straight
      4: 0.6,     // Three of a Kind
      3: 0.45,    // Two Pair
      2: 0.3,     // Pair
      1: 0.15,    // High Card
      0: 0.1      // No valid hand
    }
    
    return rankStrengths[handRanking.rank as keyof typeof rankStrengths] || 0.1
  }

  private calculatePosition(player: Player, gameState: GameState): "early" | "middle" | "late" {
    const totalPlayers = gameState.players.length
    const position = player.position
    
    if (position <= totalPlayers * 0.33) return "early"
    if (position <= totalPlayers * 0.66) return "middle"
    return "late"
  }

  private calculatePotOdds(gameState: GameState, callAmount: number): number {
    return pokerEngine.calculatePotOdds(gameState.pot, callAmount)
  }

  makeDecision(player: Player, gameState: GameState): BotAction {
    const handStrength = this.calculateHandStrength(player.cards, gameState.communityCards)
    const position = this.calculatePosition(player, gameState)
    const callAmount = gameState.currentBet - player.currentBet
    const potOdds = this.calculatePotOdds(gameState, callAmount)
    
    switch (player.playStyle) {
      case "tight-passive":
        return this.tightPassiveStrategy(handStrength, position, callAmount, gameState, potOdds)
      case "loose-passive":
        return this.loosePassiveStrategy(handStrength, position, callAmount, gameState, potOdds)
      case "tight-aggressive":
        return this.tightAggressiveStrategy(handStrength, position, callAmount, gameState, potOdds)
      case "loose-aggressive":
        return this.looseAggressiveStrategy(handStrength, position, callAmount, gameState, potOdds)
      case "gto-pro":
        return this.gtoProStrategy(handStrength, position, callAmount, gameState, potOdds)
      default:
        return this.tightAggressiveStrategy(handStrength, position, callAmount, gameState, potOdds)
    }
  }

  private tightPassiveStrategy(
    handStrength: number,
    position: string,
    callAmount: number,
    gameState: GameState,
    potOdds: number
  ): BotAction {
    // Very conservative - only plays strong hands, rarely raises
    if (handStrength < 0.3) {
      return { action: "fold", reasoning: "Weak hand, tight player folds" }
    }
    
    if (callAmount === 0) {
      return { action: "check", reasoning: "Free to see next card" }
    }
    
    if (handStrength >= 0.8) {
      // Only raises with premium hands
      const humanPlayer = gameState.players.find(p => !p.isBot)
      const maxChips = humanPlayer?.chips || 1000
      const raiseAmount = Math.min(gameState.currentBet * 2, maxChips)
      return { action: "raise", amount: raiseAmount, reasoning: "Premium hand" }
    }
    
    if (handStrength >= 0.5 && potOdds < 0.3) {
      return { action: "call", reasoning: "Decent hand with good pot odds" }
    }
    
    return { action: "fold", reasoning: "Not strong enough to continue" }
  }

  private loosePassiveStrategy(
    handStrength: number,
    position: string,
    callAmount: number,
    gameState: GameState,
    potOdds: number
  ): BotAction {
    // Plays many hands but rarely raises - calling station
    if (handStrength < 0.15) {
      return { action: "fold", reasoning: "Even calling station has limits" }
    }
    
    if (callAmount === 0) {
      return { action: "check", reasoning: "Free card is always good" }
    }
    
    // Rarely raises, even with good hands
    if (handStrength >= 0.9 && Math.random() < 0.3) {
      const raiseAmount = Math.min(gameState.currentBet * 1.5, this.getHumanPlayerChips(gameState))
      return { action: "raise", amount: raiseAmount, reasoning: "Nuts - even passive player raises" }
    }
    
    // Calls with almost anything
    const humanPlayer = gameState.players.find(p => !p.isBot)
    const humanChips = humanPlayer?.chips || 1000
    if (callAmount <= humanChips * 0.1) {
      return { action: "call", reasoning: "Small bet, will call with any pair+" }
    }
    
    if (handStrength >= 0.25) {
      return { action: "call", reasoning: "Calling station calls with decent hand" }
    }
    
    return { action: "fold", reasoning: "Too much to call with weak hand" }
  }

  private tightAggressiveStrategy(
    handStrength: number,
    position: string,
    callAmount: number,
    gameState: GameState,
    potOdds: number
  ): BotAction {
    // Selective but aggressive - TAG strategy
    if (handStrength < 0.4) {
      return { action: "fold", reasoning: "TAG doesn't play weak hands" }
    }
    
    if (callAmount === 0) {
      if (handStrength >= 0.6) {
        const betAmount = Math.floor(gameState.pot * 0.7)
        return { action: "raise", amount: betAmount, reasoning: "Betting for value" }
      }
      return { action: "check", reasoning: "Marginal hand, check to see turn" }
    }
    
    // Aggressive with strong hands
    if (handStrength >= 0.7) {
      const raiseAmount = Math.min(gameState.currentBet * 3, this.getHumanPlayerChips(gameState))
      return { action: "raise", amount: raiseAmount, reasoning: "Strong hand, raise for value" }
    }
    
    if (handStrength >= 0.5 && (position === "late" || potOdds < 0.25)) {
      return { action: "call", reasoning: "Good hand with position/pot odds" }
    }
    
    return { action: "fold", reasoning: "Not strong enough for TAG standards" }
  }

  private looseAggressiveStrategy(
    handStrength: number,
    position: string,
    callAmount: number,
    gameState: GameState,
    potOdds: number
  ): BotAction {
    // Plays many hands aggressively - LAG/Maniac style
    if (handStrength < 0.2) {
      return { action: "fold", reasoning: "Even maniacs fold the worst hands" }
    }
    
    if (callAmount === 0) {
      // Very aggressive - bets frequently
      if (Math.random() < 0.7) {
        const betAmount = Math.floor(gameState.pot * (0.5 + Math.random() * 0.8))
        return { action: "raise", amount: betAmount, reasoning: "LAG aggression" }
      }
      return { action: "check", reasoning: "Occasional check for deception" }
    }
    
    // Frequently raises with medium+ hands
    if (handStrength >= 0.4 && Math.random() < 0.6) {
      const raiseAmount = gameState.currentBet * (2 + Math.random() * 2)
      return { 
        action: "raise", 
        amount: Math.min(raiseAmount, this.getHumanPlayerChips(gameState)),
        reasoning: "LAG pressure play" 
      }
    }
    
    // Calls with many hands
    if (handStrength >= 0.25 || potOdds < 0.4) {
      return { action: "call", reasoning: "LAG calls with wide range" }
    }
    
    return { action: "fold", reasoning: "Pressure didn't work" }
  }

  private gtoProStrategy(
    handStrength: number,
    position: string,
    callAmount: number,
    gameState: GameState,
    potOdds: number
  ): BotAction {
    // Game Theory Optimal - balanced strategy
    const random = Math.random()
    
    // GTO considers many factors for balanced play
    if (handStrength < 0.3) {
      // Occasionally bluff with weak hands
      if (random < 0.15 && position === "late" && callAmount === 0) {
        const bluffAmount = Math.floor(gameState.pot * 0.6)
        return { action: "raise", amount: bluffAmount, reasoning: "GTO bluff in position" }
      }
      return { action: "fold", reasoning: "GTO fold with weak hand" }
    }
    
    if (callAmount === 0) {
      if (handStrength >= 0.7) {
        const betAmount = Math.floor(gameState.pot * 0.75)
        return { action: "raise", amount: betAmount, reasoning: "GTO value bet" }
      }
      if (handStrength >= 0.5 && random < 0.6) {
        const betAmount = Math.floor(gameState.pot * 0.5)
        return { action: "raise", amount: betAmount, reasoning: "GTO mixed strategy bet" }
      }
      return { action: "check", reasoning: "GTO check for pot control" }
    }
    
    // Balanced raising with strong hands
    if (handStrength >= 0.8) {
      const raiseAmount = gameState.currentBet * (2.5 + random * 1.5)
      return { 
        action: "raise", 
        amount: Math.min(raiseAmount, this.getHumanPlayerChips(gameState)),
        reasoning: "GTO value raise" 
      }
    }
    
    // Mixed strategy with medium hands
    if (handStrength >= 0.5) {
      if (random < 0.7) {
        return { action: "call", reasoning: "GTO call with medium strength" }
      } else {
        const raiseAmount = gameState.currentBet * 2.5
        return { 
          action: "raise", 
          amount: Math.min(raiseAmount, this.getHumanPlayerChips(gameState)),
          reasoning: "GTO semi-bluff raise" 
        }
      }
    }
    
    // Consider pot odds for calling decisions
    if (potOdds < handStrength) {
      return { action: "call", reasoning: "GTO call based on pot odds" }
    }
    
    return { action: "fold", reasoning: "GTO fold - insufficient equity" }
  }
}

export const botAI = new BotAI() 