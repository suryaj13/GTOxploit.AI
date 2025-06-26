"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Users, Bot, Play, Shield, Target, Zap, Phone, Trophy, Loader2 } from "lucide-react"
import { useGame, type PlayStyle } from "@/contexts/game-context"

const playStyles: {
  value: PlayStyle
  label: string
  description: string
  icon: React.ReactNode
  color: string
  details: string
}[] = [
  {
    value: "tight-passive",
    label: "Tight-Passive (Nit/Rock)",
    description: "Plays few hands, avoids confrontation",
    icon: <Shield className="h-4 w-4" />,
    color: "text-blue-400",
    details: "Easy to bluff, folds to aggression. When they bet, they have the nuts.",
  },
  {
    value: "loose-passive",
    label: "Loose-Passive (Calling Station)",
    description: "Plays many hands, calls frequently",
    icon: <Phone className="h-4 w-4" />,
    color: "text-green-400",
    details: "Never bluff them. Bet for value with strong hands - they'll call with anything.",
  },
  {
    value: "tight-aggressive",
    label: "Tight-Aggressive (TAG)",
    description: "Selective hands, aggressive betting",
    icon: <Target className="h-4 w-4" />,
    color: "text-purple-400",
    details: "Solid players. Respect their aggression and avoid confrontation without strong hands.",
  },
  {
    value: "loose-aggressive",
    label: "Loose-Aggressive (LAG/Maniac)",
    description: "Many hands, constant pressure",
    icon: <Zap className="h-4 w-4" />,
    color: "text-red-400",
    details: "Bluffs frequently. Hero call with decent hands and let them bluff into your strong hands.",
  },
  {
    value: "gto-pro",
    label: "GTO Pro",
    description: "Balanced, mathematically optimal play",
    icon: <Trophy className="h-4 w-4" />,
    color: "text-orange-400",
    details: "Hardest to exploit. Plays near-optimal strategy with balanced ranges and frequencies.",
  },
]

export default function GameSetup() {
  const { gameState, createGame, joinGame, addBot, startHand } = useGame()
  const [botStyle, setBotStyle] = useState<PlayStyle>("tight-aggressive")
  const [playerName, setPlayerName] = useState("You")

  const handleStartGame = async () => {
    try {
      // Create a new game
      const gameResponse = await createGame()
      
      // The gameId should be available from the response, but we'll wait a moment for state to update
      // This is a temporary fix - ideally we'd get the gameId from the response
      setTimeout(async () => {
        if (gameState.gameId) {
          try {
            // Join the game as human player
            await joinGame(gameState.gameId, playerName)
            
            // Add one bot opponent
            await addBot(botStyle)
            
            // Start the first hand
            await startHand()
          } catch (error) {
            console.error('Failed to setup game after creation:', error)
          }
        }
      }, 100)
    } catch (error) {
      console.error('Failed to start game:', error)
    }
  }

  const isLoading = gameState.isLoading
  const hasError = !!gameState.error
  const gameStarted = gameState.gameStarted

  if (gameStarted) {
    return null // Game has started, this component should be hidden
  }

  return (
    <div className="max-w-5xl mx-auto">
      <Card className="bg-gray-900/50 border-gray-800 backdrop-blur-sm">
        <CardHeader className="pb-8">
          <CardTitle className="text-white flex items-center gap-3 text-2xl font-semibold">
            <Users className="h-7 w-7 text-orange-500" />
            Heads-Up Training Setup
          </CardTitle>
          <p className="text-gray-400 mt-2">Practice 1v1 poker against AI to master heads-up GTO and exploitative strategies</p>
          {hasError && (
            <div className="mt-4 p-4 bg-red-900/20 border border-red-500/50 rounded-lg">
              <p className="text-red-400 text-sm">{gameState.error}</p>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-10">
          {/* Player Name */}
          <div className="space-y-4">
            <Label className="text-white text-xl font-medium">Your Name</Label>
            <Input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Enter your name"
              className="bg-gray-800/50 border-gray-700 text-white"
              disabled={isLoading}
            />
          </div>

          {/* Bot Configuration */}
          <div className="space-y-6">
            <Label className="text-white text-xl font-medium">Your Opponent</Label>
            <div className="p-6 bg-black/40 rounded-xl border border-gray-800">
              <div className="flex items-center gap-6 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
                    <Bot className="h-5 w-5 text-orange-500" />
                  </div>
                  <span className="text-white font-medium text-lg">AI Opponent</span>
                </div>
                <div className="flex-1">
                  <Select
                    value={botStyle}
                    onValueChange={(value: PlayStyle) => setBotStyle(value)}
                    disabled={isLoading}
                  >
                    <SelectTrigger className="bg-gray-800/50 border-gray-700 text-white h-12">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-900 border-gray-700 max-h-80">
                      {playStyles.map((style) => (
                        <SelectItem
                          key={style.value}
                          value={style.value}
                          className="text-white hover:bg-gray-800 py-3"
                        >
                          <div className="flex items-center gap-3">
                            <span className={style.color}>{style.icon}</span>
                            <div>
                              <div className="font-medium">{style.label}</div>
                              <div className="text-sm text-gray-400">{style.description}</div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Style Details */}
              {(() => {
                const selectedStyle = playStyles.find((style) => style.value === botStyle)
                return selectedStyle ? (
                  <div className="bg-gray-800/30 rounded-lg p-4 border border-gray-700/50">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={selectedStyle.color}>{selectedStyle.icon}</span>
                      <span className="text-white font-medium text-sm">Exploitation Strategy:</span>
                    </div>
                    <p className="text-gray-300 text-sm leading-relaxed">{selectedStyle.details}</p>
                  </div>
                ) : null
              })()}
            </div>
          </div>

          {/* Playing Style Guide */}
          <div className="bg-gray-800/30 rounded-xl p-6 border border-gray-700/50">
            <h3 className="text-white font-semibold text-lg mb-4 flex items-center gap-2">
              <Target className="h-5 w-5 text-orange-500" />
              Heads-Up Strategy Guide
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-blue-400" />
                  <span className="text-white font-medium">Tight-Passive:</span>
                  <span className="text-gray-400">Bluff frequently</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-green-400" />
                  <span className="text-white font-medium">Loose-Passive:</span>
                  <span className="text-gray-400">Value bet thin</span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-purple-400" />
                  <span className="text-white font-medium">Tight-Aggressive:</span>
                  <span className="text-gray-400">Play balanced</span>
                </div>
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-red-400" />
                  <span className="text-white font-medium">Loose-Aggressive:</span>
                  <span className="text-gray-400">Tighten up ranges</span>
                </div>
              </div>
            </div>
          </div>

          {/* Start Game Button */}
          <div className="text-center pt-4">
            <Button
              onClick={handleStartGame}
              disabled={isLoading || !playerName.trim()}
              className="bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white px-12 py-6 text-xl font-semibold rounded-xl transition-all duration-200 glow-ruby-orange"
              size="lg"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-3 h-6 w-6 animate-spin" />
                  Setting up game...
                </>
              ) : (
                <>
                  <Play className="mr-3 h-6 w-6" />
                  Start Training Session
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
