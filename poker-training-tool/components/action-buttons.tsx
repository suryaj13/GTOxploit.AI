"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { Card, CardContent } from "@/components/ui/card"
import { useGame } from "@/contexts/game-context"

export default function ActionButtons() {
  const { gameState, dispatch } = useGame()
  const [raiseAmount, setRaiseAmount] = useState(gameState.currentBet * 2)
  const [customRaise, setCustomRaise] = useState(false)

  const humanPlayer = gameState.players.find((p) => !p.isBot)
  if (!humanPlayer) return null

  const minRaise = gameState.currentBet * 2
  const maxRaise = humanPlayer.chips
  const callAmount = gameState.currentBet - humanPlayer.currentBet

  const handleAction = (action: "fold" | "call" | "raise" | "check", amount?: number) => {
    dispatch({
      type: "PLAYER_ACTION",
      payload: { playerId: "human", action, amount },
    })
  }

  const presetRaises = [
    { label: "Min", amount: minRaise },
    { label: "3x BB", amount: gameState.currentBet * 3 },
    { label: "Pot", amount: gameState.pot },
    { label: "All In", amount: humanPlayer.chips },
  ]

  return (
    <Card className="bg-gray-900/80 border-gray-800 backdrop-blur-sm">
      <CardContent className="p-8">
        <div className="space-y-6">
          {/* Primary Actions */}
          <div className="flex gap-4 justify-center">
            <Button
              onClick={() => handleAction("fold")}
              className="bg-red-600/90 hover:bg-red-600 text-white px-10 py-6 text-lg font-semibold rounded-xl transition-all duration-200 hover:glow-ruby"
              size="lg"
            >
              FOLD
            </Button>

            {callAmount > 0 ? (
              <Button
                onClick={() => handleAction("call", callAmount)}
                className="bg-yellow-600/90 hover:bg-yellow-600 text-black px-10 py-6 text-lg font-semibold rounded-xl transition-all duration-200"
                size="lg"
              >
                CALL ${callAmount}
              </Button>
            ) : (
              <Button
                onClick={() => handleAction("check")}
                className="bg-green-600/90 hover:bg-green-600 text-white px-10 py-6 text-lg font-semibold rounded-xl transition-all duration-200"
                size="lg"
              >
                CHECK
              </Button>
            )}

            <Button
              onClick={() => handleAction("raise", raiseAmount)}
              className="bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white px-10 py-6 text-lg font-semibold rounded-xl transition-all duration-200 glow-ruby-orange"
              size="lg"
            >
              RAISE ${raiseAmount}
            </Button>
          </div>

          {/* Raise Controls */}
          <div className="space-y-4">
            {/* Preset Raise Buttons */}
            <div className="flex gap-3 justify-center">
              {presetRaises.map((preset) => (
                <Button
                  key={preset.label}
                  variant="outline"
                  onClick={() => setRaiseAmount(Math.min(preset.amount, maxRaise))}
                  className="bg-gray-800/50 text-white border-gray-700 hover:border-orange-500 hover:bg-gray-700 transition-all duration-200 px-6 py-2"
                  disabled={preset.amount > maxRaise}
                >
                  {preset.label}
                </Button>
              ))}
            </div>

            {/* Raise Slider */}
            <div className="px-6">
              <div className="mb-3 text-center">
                <span className="text-white font-semibold text-lg">Raise: ${raiseAmount.toLocaleString()}</span>
              </div>
              <Slider
                value={[raiseAmount]}
                onValueChange={(value) => setRaiseAmount(value[0])}
                min={minRaise}
                max={maxRaise}
                step={10}
                className="w-full"
              />
              <div className="flex justify-between text-sm text-gray-400 mt-2">
                <span>Min: ${minRaise.toLocaleString()}</span>
                <span>Max: ${maxRaise.toLocaleString()}</span>
              </div>
            </div>

            {/* Custom Raise Input */}
            <div className="flex gap-3 justify-center">
              <Input
                type="number"
                placeholder="Custom amount"
                value={customRaise ? raiseAmount : ""}
                onChange={(e) => {
                  setCustomRaise(true)
                  setRaiseAmount(Math.min(Number.parseInt(e.target.value) || minRaise, maxRaise))
                }}
                className="w-40 bg-gray-800/50 border-gray-700 text-white placeholder-gray-400 rounded-lg"
                min={minRaise}
                max={maxRaise}
              />
              <Button
                variant="outline"
                onClick={() => {
                  setCustomRaise(false)
                  setRaiseAmount(minRaise)
                }}
                className="bg-gray-800/50 text-white border-gray-700 hover:border-orange-500 hover:bg-gray-700 transition-all duration-200"
              >
                Reset
              </Button>
            </div>
          </div>

          {/* Player Info */}
          <div className="text-center text-gray-400 font-mono">
            Chips: ${humanPlayer.chips.toLocaleString()} | Bet: ${humanPlayer.currentBet}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
