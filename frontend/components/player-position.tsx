"use client"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Crown, User, Bot, Shield, Phone, Target, Zap, Trophy } from "lucide-react"
import type { Player } from "@/contexts/game-context"
import PlayingCard from "@/components/playing-card"

interface PlayerPositionProps {
  player: Player
  position: number
  totalPlayers: number
  isCurrentPlayer: boolean
  dealerPosition: number
}

const getStyleIcon = (playStyle?: string) => {
  switch (playStyle) {
    case "tight-passive":
      return <Shield className="h-3 w-3 text-blue-400" />
    case "loose-passive":
      return <Phone className="h-3 w-3 text-green-400" />
    case "tight-aggressive":
      return <Target className="h-3 w-3 text-purple-400" />
    case "loose-aggressive":
      return <Zap className="h-3 w-3 text-red-400" />
    case "gto-pro":
      return <Trophy className="h-3 w-3 text-orange-400" />
    default:
      return null
  }
}

const getStyleLabel = (playStyle?: string) => {
  switch (playStyle) {
    case "tight-passive":
      return "Nit"
    case "loose-passive":
      return "Station"
    case "tight-aggressive":
      return "TAG"
    case "loose-aggressive":
      return "LAG"
    case "gto-pro":
      return "GTO"
    default:
      return ""
  }
}

const getStyleColor = (playStyle?: string) => {
  switch (playStyle) {
    case "tight-passive":
      return "bg-blue-600/80 text-white"
    case "loose-passive":
      return "bg-green-600/80 text-white"
    case "tight-aggressive":
      return "bg-purple-600/80 text-white"
    case "loose-aggressive":
      return "bg-red-600/80 text-white"
    case "gto-pro":
      return "bg-orange-600/80 text-white"
    default:
      return "bg-gray-600/80 text-white"
  }
}

export default function PlayerPosition({
  player,
  position,
  totalPlayers,
  isCurrentPlayer,
  dealerPosition,
}: PlayerPositionProps) {
  const angle = (position / totalPlayers) * 2 * Math.PI - Math.PI / 2
  const radiusX = 360  // Increased from 280
  const radiusY = 260  // Increased from 200
  const x = Math.cos(angle) * radiusX
  const y = Math.sin(angle) * radiusY

  const isDealer = position === dealerPosition
  const isSmallBlind = position === (dealerPosition + 1) % totalPlayers
  const isBigBlind = position === (dealerPosition + 2) % totalPlayers

  return (
    <div
      className="absolute transform -translate-x-1/2 -translate-y-1/2"
      style={{
        left: `calc(50% + ${x}px)`,
        top: `calc(50% + ${y}px)`,
      }}
    >
      <Card
        className={`p-3 min-w-[140px] max-w-[160px] backdrop-blur-sm transition-all duration-300 ${
          isCurrentPlayer
            ? "bg-orange-500/20 border-orange-500 glow-ruby-orange"
            : player.isFolded
              ? "bg-gray-900/40 border-gray-700/50 opacity-60"
              : "bg-gray-900/80 border-gray-700"
        }`}
      >
        {/* Player Info */}
        <div className="text-center mb-3">
          <div className="flex items-center justify-center gap-2 mb-2">
            {player.isBot ? <Bot className="h-4 w-4 text-gray-400" /> : <User className="h-4 w-4 text-orange-500" />}
            <span className={`font-semibold text-sm ${isCurrentPlayer ? "text-white" : "text-gray-200"}`}>
              {player.name}
            </span>
            {isDealer && <Crown className="h-4 w-4 text-orange-500" />}
          </div>

          {/* Position Badges */}
          <div className="flex justify-center gap-1 mb-2">
            {isDealer && <Badge className="bg-orange-500 text-white text-xs px-2 py-1 font-medium">D</Badge>}
            {isSmallBlind && <Badge className="bg-orange-500 text-white text-xs px-2 py-1 font-medium">SB</Badge>}
            {isBigBlind && <Badge className="bg-red-500 text-white text-xs px-2 py-1 font-medium">BB</Badge>}
          </div>

          {/* Play Style Badge */}
          {player.isBot && player.playStyle && (
            <div className="flex justify-center mb-2">
              <Badge
                className={`text-xs px-2 py-1 font-medium flex items-center gap-1 ${getStyleColor(player.playStyle)}`}
              >
                {getStyleIcon(player.playStyle)}
                {getStyleLabel(player.playStyle)}
              </Badge>
            </div>
          )}

          {/* Chips */}
          <div className="text-lg font-bold text-white mb-1">${player.chips.toLocaleString()}</div>

          {/* Current Bet */}
          {player.currentBet > 0 && (
            <div className="text-sm text-orange-400 font-medium">Bet: ${player.currentBet}</div>
          )}
        </div>

        {/* Player Cards */}
        <div className="flex justify-center gap-2">
          {player.cards.length > 0 ? (
            player.cards.map((card, index) => (
              <div key={index} className="scale-75">
                {player.isBot ? (
                  // Always hide bot cards - this is poker!
                  <div className="w-12 h-18 bg-gray-800 rounded-lg border border-gray-600 flex items-center justify-center">
                    <div className="w-8 h-12 bg-gray-700 rounded border border-gray-600"></div>
                  </div>
                ) : (
                  // Only show human player's cards
                  <PlayingCard card={card} />
                )}
              </div>
            ))
          ) : (
            <div className="flex gap-2">
              <div className="w-12 h-18 bg-gray-800/50 rounded-lg border border-gray-700/50 scale-75"></div>
              <div className="w-12 h-18 bg-gray-800/50 rounded-lg border border-gray-700/50 scale-75"></div>
            </div>
          )}
        </div>

        {/* Action Status */}
        {player.isFolded && (
          <div className="text-center mt-3">
            <Badge className="bg-red-600/80 text-white text-xs font-medium">FOLDED</Badge>
          </div>
        )}
        {player.isAllIn && (
          <div className="text-center mt-3">
            <Badge className="bg-purple-600/80 text-white text-xs font-medium">ALL IN</Badge>
          </div>
        )}
      </Card>
    </div>
  )
}
