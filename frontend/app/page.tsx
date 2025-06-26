"use client"
import PokerTable from "@/components/poker-table"
import GameSetup from "@/components/game-setup"
import { GameProvider, useGame } from "@/contexts/game-context"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertTriangle } from "lucide-react"

function HomePage() {
  return (
    <GameProvider>
      <div className="min-h-screen bg-black">
        <div className="container mx-auto px-6 py-8">
          <header className="text-center mb-12">
            <h1 className="text-5xl font-bold text-gradient mb-3 tracking-tight">GTOxploit.ai</h1>
            <p className="text-gray-400 text-lg font-light">
              Master GTO and exploitative poker with AI-powered coaching
            </p>
          </header>

          <GameContent />
        </div>
      </div>
    </GameProvider>
  )
}

function GameContent() {
  const { gameState } = useGame()

  // Show error if there's one
  if (gameState.error) {
    return (
      <div className="max-w-2xl mx-auto">
        <Alert className="bg-red-900/20 border-red-500/50">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="text-red-400">
            {gameState.error}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Show game setup if game hasn't started
  if (!gameState.gameStarted) {
    return <GameSetup />
  }

  // Show poker table if game is active
  return <PokerTable />
}

export default HomePage
