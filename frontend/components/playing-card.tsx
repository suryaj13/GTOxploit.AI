"use client"

import type { Card } from "@/lib/api"

interface PlayingCardProps {
  card: Card
  className?: string
}

export default function PlayingCard({ card, className = "" }: PlayingCardProps) {
  const getSuitSymbol = (suit: Card["suit"]) => {
    switch (suit) {
      case "hearts":
        return "♥"
      case "diamonds":
        return "♦"
      case "clubs":
        return "♣"
      case "spades":
        return "♠"
      default:
        return ""
    }
  }

  const getSuitBackground = (suit: Card["suit"]) => {
    switch (suit) {
      case "hearts":
        return "bg-red-600"
      case "diamonds":
        return "bg-blue-600"
      case "clubs":
        return "bg-green-600"
      case "spades":
        return "bg-gray-700"
      default:
        return "bg-gray-600"
    }
  }

  return (
    <div
      className={`
      w-16 h-20 rounded-lg shadow-lg flex items-center justify-center
      transition-all duration-200 hover:shadow-xl hover:-translate-y-1 ${getSuitBackground(card.suit)} ${className}
    `}
    >
      <div className="text-center">
        {/* Card Rank */}
        <div className="text-white font-bold text-2xl font-mono leading-none mb-1">
          {card.rank}
        </div>
        {/* Suit Symbol */}
        <div className="text-white text-lg">
          {getSuitSymbol(card.suit)}
        </div>
      </div>
    </div>
  )
}
