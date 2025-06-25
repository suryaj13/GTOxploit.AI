"use client"

import type { Card } from "@/contexts/game-context"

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

  const getSuitColor = (suit: Card["suit"]) => {
    return suit === "hearts" || suit === "diamonds" ? "text-red-500" : "text-gray-900"
  }

  return (
    <div
      className={`
      w-16 h-24 rounded-xl bg-white border border-gray-200 shadow-lg flex flex-col justify-between p-2
      transition-all duration-200 hover:shadow-xl hover:-translate-y-1 ${className}
    `}
    >
      {/* Top left corner */}
      <div className={`text-xs font-bold ${getSuitColor(card.suit)} leading-none`}>
        <div className="font-mono">{card.rank}</div>
        <div className="text-center text-sm">{getSuitSymbol(card.suit)}</div>
      </div>

      {/* Center symbol */}
      <div className={`text-2xl ${getSuitColor(card.suit)} text-center`}>{getSuitSymbol(card.suit)}</div>

      {/* Bottom right corner (rotated) */}
      <div className={`text-xs font-bold ${getSuitColor(card.suit)} leading-none transform rotate-180 self-end`}>
        <div className="font-mono">{card.rank}</div>
        <div className="text-center text-sm">{getSuitSymbol(card.suit)}</div>
      </div>
    </div>
  )
}
