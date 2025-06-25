"use client"
import PokerTable from "@/components/poker-table"
import GameSetup from "@/components/game-setup"
import { GameProvider, useGame } from "@/contexts/game-context"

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
  const { gameState, startGame } = useGame()

  if (!gameState.gameStarted) {
    return <GameSetup onStartGame={startGame} />
  }

  return <PokerTable />
}

export default HomePage
