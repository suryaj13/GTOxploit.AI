import { streamText } from "ai"
import { openai } from "@ai-sdk/openai"

export async function POST(req: Request) {
  const { messages, gameState } = await req.json()

  const systemPrompt = `You are an expert poker coach and strategist. You help players improve their poker skills by providing:

1. Hand analysis and recommendations
2. Pot odds calculations
3. Strategic advice based on position, opponents, and game flow
4. Post-hand reviews and learning opportunities

Current game context:
- Game phase: ${gameState?.gamePhase || "unknown"}
- Pot size: $${gameState?.pot || 0}
- Number of players: ${gameState?.players?.length || 0}
- Community cards: ${gameState?.communityCards?.length || 0} revealed

Keep your responses concise, actionable, and educational. Focus on helping the player understand the reasoning behind your advice.`

  const result = await streamText({
    model: openai("gpt-4o"),
    system: systemPrompt,
    messages,
  })

  return result.toDataStreamResponse()
}
