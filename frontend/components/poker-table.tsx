"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { MessageCircle, Settings, RotateCcw } from "lucide-react"
import { useGame } from "@/contexts/game-context"
import PlayingCard from "@/components/playing-card"
import PlayerPosition from "@/components/player-position"
import ActionButtons from "@/components/action-buttons"
import AIAssistant from "@/components/ai-assistant"
import ActionHistory from "@/components/action-history"

export default function PokerTable() {
  const { gameState, dispatch, startHand } = useGame()
  const [showAssistant, setShowAssistant] = useState(false)

  const toggleAssistant = () => {
    setShowAssistant(!showAssistant)
    dispatch({ type: "TOGGLE_AI_ASSISTANT" })
  }

  const handleNewHand = async () => {
    try {
      await startHand()
    } catch (error) {
      console.error('Failed to start new hand:', error)
    }
  }

  const handleResetGame = () => {
    dispatch({ type: "RESET_GAME" })
  }

  return (
    <div className="relative">
      {/* Header Controls */}
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center gap-6">
          <Badge className="bg-gray-900/80 text-orange-500 border-gray-700 px-4 py-2 text-sm font-medium">
            {gameState.gamePhase.toUpperCase()}
          </Badge>
          <Badge className="bg-gray-900/80 text-white border-gray-700 px-4 py-2 text-sm font-medium">
            Pot: ${gameState.pot}
          </Badge>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={toggleAssistant}
            className={`${
              showAssistant
                ? "bg-orange-500 text-white border-orange-500 glow-ruby-orange"
                : "bg-gray-900/80 text-white border-gray-700 hover:border-orange-500"
            } transition-all duration-300`}
          >
            <MessageCircle className="h-4 w-4 mr-2" />
            GTO Coach
          </Button>
          <Button
            variant="outline"
            className="bg-gray-900/80 text-white border-gray-700 hover:border-orange-500 transition-all duration-300"
          >
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
          <Button
            variant="outline"
            onClick={handleNewHand}
            disabled={gameState.isLoading}
            className="bg-gray-900/80 text-white border-gray-700 hover:border-orange-500 transition-all duration-300"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            New Hand
          </Button>
          <Button
            variant="outline"
            onClick={handleResetGame}
            className="bg-red-900/80 text-white border-red-700 hover:border-red-500 transition-all duration-300"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset Game
          </Button>
        </div>
      </div>

      <div className="flex gap-8">
        {/* Main Game Area */}
        <div className="flex-1">
          {/* Poker Table */}
          <div className="relative">
            {/* Table Background */}
            <div className="w-full h-[800px] bg-gradient-to-br from-gray-900 via-black to-gray-900 rounded-full border-4 border-gray-800 shadow-2xl relative overflow-hidden">
              {/* Subtle inner glow */}
              <div className="absolute inset-4 rounded-full border border-gray-700/30"></div>

              {/* Community Cards Area */}
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                <div className="flex gap-3 mb-6 justify-center">
                  {gameState.communityCards.map((card, index) => (
                    <PlayingCard key={index} card={card} />
                  ))}
                  {/* Placeholder cards */}
                  {Array.from({ length: 5 - gameState.communityCards.length }, (_, index) => (
                    <div
                      key={`placeholder-${index}`}
                      className="w-16 h-24 bg-gray-800/50 rounded-lg border border-gray-700/50"
                    ></div>
                  ))}
                </div>
                <div className="text-center">
                  <div className="bg-gradient-to-r from-orange-500 to-red-600 text-white font-bold text-xl px-6 py-3 rounded-full glow-ruby-orange">
                    ${gameState.pot}
                  </div>
                </div>
              </div>

              {/* Player Positions */}
              {gameState.players.map((player, index) => (
                <PlayerPosition
                  key={player.id}
                  player={player}
                  position={index}
                  totalPlayers={gameState.players.length}
                  isCurrentPlayer={index === gameState.currentPlayer}
                  dealerPosition={gameState.dealerPosition}
                />
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-8">
            <ActionButtons />
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="w-80 space-y-6">
          {/* Action History */}
          <ActionHistory />
          
          {/* AI Assistant */}
          {showAssistant && <AIAssistant />}
        </div>
      </div>
    </div>
  )
}
