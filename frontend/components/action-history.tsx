"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Clock, User, Bot } from "lucide-react"
import { useGame } from "@/contexts/game-context"

interface ActionHistoryProps {
  className?: string
}

export default function ActionHistory({ className = "" }: ActionHistoryProps) {
  const { gameState } = useGame()

  // Get recent actions from game state
  const recentActions = gameState.handHistory?.slice(-10) || []

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case "fold":
        return "bg-red-600/80 text-white"
      case "call":
        return "bg-yellow-600/80 text-white"
      case "raise":
      case "bet":
        return "bg-orange-600/80 text-white"
      case "check":
        return "bg-green-600/80 text-white"
      case "all-in":
        return "bg-purple-600/80 text-white"
      default:
        return "bg-gray-600/80 text-white"
    }
  }

  const formatAction = (action: any) => {
    if (action.amount && action.amount > 0) {
      return `${action.action.toUpperCase()} $${action.amount}`
    }
    return action.action.toUpperCase()
  }

  const getPlayerName = (playerId: string) => {
    const player = gameState.players.find(p => p.id === playerId)
    return player?.name || "Unknown"
  }

  const isBot = (playerId: string) => {
    const player = gameState.players.find(p => p.id === playerId)
    return player?.isBot || false
  }

  if (recentActions.length === 0) {
    return (
      <Card className={`bg-gray-900/50 border-gray-800 backdrop-blur-sm ${className}`}>
        <CardHeader className="pb-3">
          <CardTitle className="text-white flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-orange-500" />
            Recent Actions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-400 text-sm text-center py-4">
            No actions yet. Game will start soon...
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={`bg-gray-900/50 border-gray-800 backdrop-blur-sm ${className}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-white flex items-center gap-2 text-lg">
          <Clock className="h-5 w-5 text-orange-500" />
          Recent Actions
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-48">
          <div className="space-y-2">
            {recentActions.map((action, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg border border-gray-700/50"
              >
                <div className="flex items-center gap-3">
                  {isBot(action.player_id) ? (
                    <Bot className="h-4 w-4 text-gray-400" />
                  ) : (
                    <User className="h-4 w-4 text-orange-500" />
                  )}
                  <span className="text-white font-medium text-sm">
                    {getPlayerName(action.player_id)}
                  </span>
                </div>
                <Badge className={`${getActionColor(action.action)} text-xs font-medium`}>
                  {formatAction(action)}
                </Badge>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
} 