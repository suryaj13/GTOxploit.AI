"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Users, Bot, Play, Shield, Target, Zap, Phone, Trophy } from "lucide-react"
import type { PlayStyle } from "@/contexts/game-context"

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

interface GameSetupProps {
  onStartGame: (numBots: number, botStyles: PlayStyle[]) => void
}

export default function GameSetup({ onStartGame }: GameSetupProps) {
  const [numBots, setNumBots] = useState(3)
  const [botStyles, setBotStyles] = useState<PlayStyle[]>(["tight-aggressive", "loose-aggressive", "tight-passive"])

  const handleNumBotsChange = (value: number[]) => {
    const newNumBots = value[0]
    setNumBots(newNumBots)

    const newBotStyles = [...botStyles]
    if (newNumBots > botStyles.length) {
      for (let i = botStyles.length; i < newNumBots; i++) {
        newBotStyles.push("tight-aggressive")
      }
    } else if (newNumBots < botStyles.length) {
      newBotStyles.splice(newNumBots)
    }
    setBotStyles(newBotStyles)
  }

  const handleBotStyleChange = (index: number, style: PlayStyle) => {
    const newBotStyles = [...botStyles]
    newBotStyles[index] = style
    setBotStyles(newBotStyles)
  }

  const handleStartGame = () => {
    onStartGame(numBots, botStyles)
  }

  return (
    <div className="max-w-5xl mx-auto">
      <Card className="bg-gray-900/50 border-gray-800 backdrop-blur-sm">
        <CardHeader className="pb-8">
          <CardTitle className="text-white flex items-center gap-3 text-2xl font-semibold">
            <Users className="h-7 w-7 text-orange-500" />
            Training Setup
          </CardTitle>
          <p className="text-gray-400 mt-2">Configure your opponents to practice GTO and exploitative strategies</p>
        </CardHeader>
        <CardContent className="space-y-10">
          {/* Number of Bots */}
          <div className="space-y-6">
            <Label className="text-white text-xl font-medium">Opponents</Label>
            <div className="px-4">
              <Slider
                value={[numBots]}
                onValueChange={handleNumBotsChange}
                max={8}
                min={1}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-sm text-gray-500 mt-3">
                <span>1</span>
                <span className="text-orange-500 font-semibold text-lg">{numBots} Bots</span>
                <span>8</span>
              </div>
            </div>
          </div>

          {/* Bot Configurations */}
          <div className="space-y-6">
            <Label className="text-white text-xl font-medium">Bot Playing Styles</Label>
            <div className="grid gap-4">
              {Array.from({ length: numBots }, (_, index) => {
                const selectedStyle = playStyles.find((style) => style.value === botStyles[index])
                return (
                  <div key={index} className="p-6 bg-black/40 rounded-xl border border-gray-800">
                    <div className="flex items-center gap-6 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
                          <Bot className="h-5 w-5 text-orange-500" />
                        </div>
                        <span className="text-white font-medium text-lg">Bot {index + 1}</span>
                      </div>
                      <div className="flex-1">
                        <Select
                          value={botStyles[index]}
                          onValueChange={(value: PlayStyle) => handleBotStyleChange(index, value)}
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
                    {selectedStyle && (
                      <div className="bg-gray-800/30 rounded-lg p-4 border border-gray-700/50">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={selectedStyle.color}>{selectedStyle.icon}</span>
                          <span className="text-white font-medium text-sm">Exploitation Strategy:</span>
                        </div>
                        <p className="text-gray-300 text-sm leading-relaxed">{selectedStyle.details}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Playing Style Guide */}
          <div className="bg-gray-800/30 rounded-xl p-6 border border-gray-700/50">
            <h3 className="text-white font-semibold text-lg mb-4 flex items-center gap-2">
              <Target className="h-5 w-5 text-orange-500" />
              Quick Style Guide
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-blue-400" />
                  <span className="text-white font-medium">Tight-Passive:</span>
                  <span className="text-gray-400">Bluff them easily</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-green-400" />
                  <span className="text-white font-medium">Loose-Passive:</span>
                  <span className="text-gray-400">Value bet, never bluff</span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-purple-400" />
                  <span className="text-white font-medium">Tight-Aggressive:</span>
                  <span className="text-gray-400">Respect their bets</span>
                </div>
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-red-400" />
                  <span className="text-white font-medium">Loose-Aggressive:</span>
                  <span className="text-gray-400">Call down lighter</span>
                </div>
              </div>
            </div>
          </div>

          {/* Start Game Button */}
          <div className="pt-6">
            <Button
              onClick={handleStartGame}
              className="w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white text-xl py-8 rounded-xl font-semibold tracking-wide glow-ruby-orange transition-all duration-300"
              size="lg"
            >
              <Play className="h-6 w-6 mr-3" />
              Start GTOxploit Session
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
