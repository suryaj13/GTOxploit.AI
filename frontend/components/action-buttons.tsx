"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import { Loader2 } from "lucide-react"
import { useGame } from "@/contexts/game-context"

export default function ActionButtons() {
  const { gameState, playerAction } = useGame()
  const [betAmount, setBetAmount] = useState(0)

  // Find the human player
  const humanPlayer = gameState.players.find(p => !p.isBot)
  const currentPlayer = gameState.players[gameState.currentPlayer]
  const isPlayerTurn = humanPlayer && currentPlayer && humanPlayer.id === currentPlayer.id

  if (!humanPlayer || !isPlayerTurn) {
    return (
      <Card className="bg-gray-900/80 border-gray-800 backdrop-blur-sm">
        <CardContent className="p-8">
          <div className="text-center text-gray-400">
            {gameState.isLoading ? (
              <div className="flex items-center justify-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin" />
                Processing...
              </div>
            ) : !humanPlayer ? (
              "Waiting for game to start..."
            ) : (
              <div>
                <div>Waiting for your turn...</div>
                <div className="text-xs mt-2 text-gray-500">
                  Current: {currentPlayer?.name || 'None'}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  const callAmount = Math.max(0, gameState.currentBet - humanPlayer.currentBet)
  const minRaise = gameState.minRaise + callAmount
  const maxRaise = humanPlayer.chips

  const handleAction = async (action: "fold" | "call" | "raise" | "check" | "all-in", amount?: number) => {
    try {
      await playerAction(action, amount)
    } catch (error) {
      console.error('Failed to perform action:', error)
    }
  }

  const canCheck = callAmount === 0
  const canCall = callAmount > 0 && callAmount <= humanPlayer.chips
  const canRaise = humanPlayer.chips > callAmount

  return (
    <Card className="bg-gray-900/80 border-gray-800 backdrop-blur-sm">
      <CardContent className="p-8">
        <div className="space-y-6">
          {/* Player Info */}
          <div className="text-center">
            <h3 className="text-white font-semibold text-lg">Your Turn</h3>
            <p className="text-gray-400 text-sm">
              Chips: ${humanPlayer.chips} | To Call: ${callAmount}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 justify-center">
            <Button
              onClick={() => handleAction("fold")}
              variant="outline"
              className="bg-red-900/20 border-red-600 text-red-400 hover:bg-red-900/40 hover:border-red-500 px-8 py-6 text-lg font-semibold"
              disabled={gameState.isLoading}
            >
              Fold
            </Button>
            
            {canCheck && (
              <Button
                onClick={() => handleAction("check")}
                variant="outline"
                className="bg-green-900/20 border-green-600 text-green-400 hover:bg-green-900/40 hover:border-green-500 px-8 py-6 text-lg font-semibold"
                disabled={gameState.isLoading}
              >
                Check
              </Button>
            )}
            
            {canCall && (
              <Button
                onClick={() => handleAction("call", callAmount)}
                variant="outline"
                className="bg-blue-900/20 border-blue-600 text-blue-400 hover:bg-blue-900/40 hover:border-blue-500 px-8 py-6 text-lg font-semibold"
                disabled={gameState.isLoading}
              >
                Call ${callAmount}
              </Button>
            )}
          </div>

          {/* Raise Controls */}
          {canRaise && (
            <div className="space-y-4">
              <div className="text-center">
                <label className="text-white font-medium">Raise Amount: ${betAmount}</label>
              </div>
              <Slider
                value={[betAmount]}
                onValueChange={(value) => setBetAmount(value[0])}
                max={maxRaise}
                min={minRaise}
                step={5}
                className="w-full"
              />
              <div className="flex gap-4 justify-center">
                <Button
                  onClick={() => handleAction("raise", betAmount)}
                  className="bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white px-8 py-6 text-lg font-semibold glow-ruby-orange"
                  disabled={gameState.isLoading || betAmount < minRaise}
                >
                  Raise ${betAmount}
                </Button>
                <Button
                  onClick={() => handleAction("all-in", humanPlayer.chips)}
                  variant="outline"
                  className="bg-purple-900/20 border-purple-600 text-purple-400 hover:bg-purple-900/40 hover:border-purple-500 px-8 py-6 text-lg font-semibold"
                  disabled={gameState.isLoading}
                >
                  All-In
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
