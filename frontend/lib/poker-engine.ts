export interface Card {
  suit: "hearts" | "diamonds" | "clubs" | "spades"
  rank: string
  value: number
}

export interface HandRanking {
  rank: number
  name: string
  cards: Card[]
}

export class PokerEngine {
  private deck: Card[] = []

  constructor() {
    this.createDeck()
  }

  private createDeck(): void {
    const suits: Card["suit"][] = ["hearts", "diamonds", "clubs", "spades"]
    const ranks = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]
    
    this.deck = []
    for (const suit of suits) {
      for (let i = 0; i < ranks.length; i++) {
        this.deck.push({
          suit,
          rank: ranks[i],
          value: i + 2
        })
      }
    }
  }

  shuffleDeck(): void {
    for (let i = this.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]
    }
  }

  dealCard(): Card | null {
    return this.deck.pop() || null
  }

  resetDeck(): void {
    this.createDeck()
    this.shuffleDeck()
  }

  evaluateHand(playerCards: Card[], communityCards: Card[]): HandRanking {
    const allCards = [...playerCards, ...communityCards]
    if (allCards.length < 5) {
      return { rank: 0, name: "High Card", cards: playerCards }
    }

    // Sort cards by value (highest first)
    const sortedCards = allCards.sort((a, b) => b.value - a.value)
    
    // Check for each hand type (highest to lowest)
    const royalFlush = this.checkRoyalFlush(sortedCards)
    if (royalFlush) return royalFlush

    const straightFlush = this.checkStraightFlush(sortedCards)
    if (straightFlush) return straightFlush

    const fourOfAKind = this.checkFourOfAKind(sortedCards)
    if (fourOfAKind) return fourOfAKind

    const fullHouse = this.checkFullHouse(sortedCards)
    if (fullHouse) return fullHouse

    const flush = this.checkFlush(sortedCards)
    if (flush) return flush

    const straight = this.checkStraight(sortedCards)
    if (straight) return straight

    const threeOfAKind = this.checkThreeOfAKind(sortedCards)
    if (threeOfAKind) return threeOfAKind

    const twoPair = this.checkTwoPair(sortedCards)
    if (twoPair) return twoPair

    const pair = this.checkPair(sortedCards)
    if (pair) return pair

    return this.getHighCard(sortedCards)
  }

  private checkRoyalFlush(cards: Card[]): HandRanking | null {
    const suits = this.groupBySuit(cards)
    for (const suit in suits) {
      if (suits[suit].length >= 5) {
        const suitCards = suits[suit].sort((a, b) => b.value - a.value)
        if (suitCards[0].value === 14 && suitCards[1].value === 13 && 
            suitCards[2].value === 12 && suitCards[3].value === 11 && 
            suitCards[4].value === 10) {
          return { rank: 10, name: "Royal Flush", cards: suitCards.slice(0, 5) }
        }
      }
    }
    return null
  }

  private checkStraightFlush(cards: Card[]): HandRanking | null {
    const suits = this.groupBySuit(cards)
    for (const suit in suits) {
      if (suits[suit].length >= 5) {
        const straight = this.checkStraight(suits[suit])
        if (straight) {
          return { rank: 9, name: "Straight Flush", cards: straight.cards }
        }
      }
    }
    return null
  }

  private checkFourOfAKind(cards: Card[]): HandRanking | null {
    const ranks = this.groupByRank(cards)
    for (const rank in ranks) {
      if (ranks[rank].length === 4) {
        const remaining = cards.filter(c => c.rank !== rank).slice(0, 1)
        return { rank: 8, name: "Four of a Kind", cards: [...ranks[rank], ...remaining] }
      }
    }
    return null
  }

  private checkFullHouse(cards: Card[]): HandRanking | null {
    const ranks = this.groupByRank(cards)
    let threeOfAKind: Card[] = []
    let pair: Card[] = []

    for (const rank in ranks) {
      if (ranks[rank].length === 3 && threeOfAKind.length === 0) {
        threeOfAKind = ranks[rank]
      } else if (ranks[rank].length >= 2 && pair.length === 0) {
        pair = ranks[rank].slice(0, 2)
      }
    }

    if (threeOfAKind.length === 3 && pair.length === 2) {
      return { rank: 7, name: "Full House", cards: [...threeOfAKind, ...pair] }
    }
    return null
  }

  private checkFlush(cards: Card[]): HandRanking | null {
    const suits = this.groupBySuit(cards)
    for (const suit in suits) {
      if (suits[suit].length >= 5) {
        const flushCards = suits[suit].sort((a, b) => b.value - a.value).slice(0, 5)
        return { rank: 6, name: "Flush", cards: flushCards }
      }
    }
    return null
  }

  private checkStraight(cards: Card[]): HandRanking | null {
    const uniqueValues = [...new Set(cards.map(c => c.value))].sort((a, b) => b - a)
    
    // Check for regular straight
    for (let i = 0; i <= uniqueValues.length - 5; i++) {
      if (uniqueValues[i] - uniqueValues[i + 4] === 4) {
        const straightCards: Card[] = []
        for (let j = 0; j < 5; j++) {
          const card = cards.find(c => c.value === uniqueValues[i + j])
          if (card) straightCards.push(card)
        }
        return { rank: 5, name: "Straight", cards: straightCards }
      }
    }

    // Check for A-2-3-4-5 straight (wheel)
    if (uniqueValues.includes(14) && uniqueValues.includes(5) && 
        uniqueValues.includes(4) && uniqueValues.includes(3) && uniqueValues.includes(2)) {
      const wheelCards: Card[] = []
      for (const value of [14, 5, 4, 3, 2]) {
        const card = cards.find(c => c.value === value)
        if (card) wheelCards.push(card)
      }
      return { rank: 5, name: "Straight", cards: wheelCards }
    }

    return null
  }

  private checkThreeOfAKind(cards: Card[]): HandRanking | null {
    const ranks = this.groupByRank(cards)
    for (const rank in ranks) {
      if (ranks[rank].length === 3) {
        const remaining = cards.filter(c => c.rank !== rank)
          .sort((a, b) => b.value - a.value).slice(0, 2)
        return { rank: 4, name: "Three of a Kind", cards: [...ranks[rank], ...remaining] }
      }
    }
    return null
  }

  private checkTwoPair(cards: Card[]): HandRanking | null {
    const ranks = this.groupByRank(cards)
    const pairs: Card[] = []
    
    for (const rank in ranks) {
      if (ranks[rank].length >= 2 && pairs.length < 4) {
        pairs.push(...ranks[rank].slice(0, 2))
      }
    }

    if (pairs.length >= 4) {
      const remaining = cards.filter(c => !pairs.some(p => p.rank === c.rank && p.suit === c.suit))
        .sort((a, b) => b.value - a.value).slice(0, 1)
      return { rank: 3, name: "Two Pair", cards: [...pairs.slice(0, 4), ...remaining] }
    }
    return null
  }

  private checkPair(cards: Card[]): HandRanking | null {
    const ranks = this.groupByRank(cards)
    for (const rank in ranks) {
      if (ranks[rank].length >= 2) {
        const pairCards = ranks[rank].slice(0, 2)
        const remaining = cards.filter(c => c.rank !== rank)
          .sort((a, b) => b.value - a.value).slice(0, 3)
        return { rank: 2, name: "Pair", cards: [...pairCards, ...remaining] }
      }
    }
    return null
  }

  private getHighCard(cards: Card[]): HandRanking {
    const highCards = cards.sort((a, b) => b.value - a.value).slice(0, 5)
    return { rank: 1, name: "High Card", cards: highCards }
  }

  private groupBySuit(cards: Card[]): Record<string, Card[]> {
    return cards.reduce((acc, card) => {
      if (!acc[card.suit]) acc[card.suit] = []
      acc[card.suit].push(card)
      return acc
    }, {} as Record<string, Card[]>)
  }

  private groupByRank(cards: Card[]): Record<string, Card[]> {
    return cards.reduce((acc, card) => {
      if (!acc[card.rank]) acc[card.rank] = []
      acc[card.rank].push(card)
      return acc
    }, {} as Record<string, Card[]>)
  }

  calculatePotOdds(potSize: number, betToCall: number): number {
    return betToCall / (potSize + betToCall)
  }

  calculateEquity(playerHand: HandRanking, opponentHands: HandRanking[]): number {
    let wins = 0
    for (const opponentHand of opponentHands) {
      if (playerHand.rank > opponentHand.rank) {
        wins++
      } else if (playerHand.rank === opponentHand.rank) {
        // Compare high cards or kickers for equal hand ranks
        wins += 0.5 // Simplified - tie handling
      }
    }
    return wins / opponentHands.length
  }
}

export const pokerEngine = new PokerEngine() 