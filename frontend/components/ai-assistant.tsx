"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { MessageCircle, Send, Bot, User, Lightbulb, TrendingUp, Target } from "lucide-react"
import { useGame } from "@/contexts/game-context"

interface Message {
  id: string
  type: "user" | "assistant"
  content: string
  timestamp: Date
  category?: "hint" | "analysis" | "strategy"
}

export default function AIAssistant() {
  const { gameState } = useGame()
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      type: "assistant",
      content:
        "Welcome to GTOxploit.ai! I'm your poker coach specializing in GTO strategy and exploitative play. I'll analyze your decisions and help you improve. Ask me anything!",
      timestamp: new Date(),
      category: "strategy",
    },
  ])
  const [inputMessage, setInputMessage] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
    }
  }, [messages])

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: inputMessage,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInputMessage("")
    setIsLoading(true)

    try {
      const response = await generateAIResponse(inputMessage, gameState)

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: response.content,
        timestamp: new Date(),
        category: response.category,
      }

      setMessages((prev) => [...prev, assistantMessage])
    } catch (error) {
      console.error("Error generating AI response:", error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: "I'm having trouble processing your request. Please try again.",
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const getCategoryIcon = (category?: string) => {
    switch (category) {
      case "hint":
        return <Lightbulb className="h-4 w-4 text-yellow-400" />
      case "analysis":
        return <TrendingUp className="h-4 w-4 text-blue-400" />
      case "strategy":
        return <Target className="h-4 w-4 text-orange-500" />
      default:
        return <Bot className="h-4 w-4 text-gray-400" />
    }
  }

  const getCategoryColor = (category?: string) => {
    switch (category) {
      case "hint":
        return "bg-yellow-600/80"
      case "analysis":
        return "bg-blue-600/80"
      case "strategy":
        return "bg-orange-600/80"
      default:
        return "bg-gray-600/80"
    }
  }

  return (
    <Card className="h-[600px] bg-gray-900/80 border-gray-800 backdrop-blur-sm flex flex-col">
      <CardHeader className="pb-4">
        <CardTitle className="text-white flex items-center gap-3 text-xl font-semibold">
          <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center">
            <MessageCircle className="h-5 w-5 text-orange-500" />
          </div>
          GTOxploit Coach
        </CardTitle>
        <div className="flex gap-2">
          <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30 text-xs font-medium">Online</Badge>
          <Badge className="bg-gray-800/50 text-gray-300 border-gray-700 text-xs font-medium">
            {gameState.gamePhase.toUpperCase()}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-4 pt-0">
        {/* Messages */}
        <ScrollArea className="flex-1 pr-4" ref={scrollAreaRef}>
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.type === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.type === "assistant" && (
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center">
                      <Bot className="h-4 w-4 text-orange-500" />
                    </div>
                  </div>
                )}

                <div className={`max-w-[80%] ${message.type === "user" ? "order-2" : ""}`}>
                  {message.type === "assistant" && message.category && (
                    <div className="flex items-center gap-2 mb-2">
                      {getCategoryIcon(message.category)}
                      <Badge className={`${getCategoryColor(message.category)} text-white text-xs font-medium`}>
                        {message.category.toUpperCase()}
                      </Badge>
                    </div>
                  )}

                  <div
                    className={`p-4 rounded-xl ${
                      message.type === "user" ? "bg-orange-500/90 text-white" : "bg-gray-800/80 text-gray-100"
                    }`}
                  >
                    <p className="text-sm leading-relaxed">{message.content}</p>
                    <p className="text-xs opacity-70 mt-2">
                      {message.timestamp.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                {message.type === "user" && (
                  <div className="flex-shrink-0 order-3">
                    <div className="w-8 h-8 bg-gray-700 rounded-full flex items-center justify-center">
                      <User className="h-4 w-4 text-gray-300" />
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center">
                  <Bot className="h-4 w-4 text-orange-500" />
                </div>
                <div className="bg-gray-800/80 text-white p-4 rounded-xl">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div
                      className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0.1s" }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0.2s" }}
                    ></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Input */}
        <div className="space-y-3 mt-4">
          <div className="flex gap-2">
            <Input
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask about GTO strategy or exploitative play..."
              className="bg-gray-800/50 border-gray-700 text-white placeholder-gray-400 rounded-lg"
              disabled={isLoading}
            />
            <Button
              onClick={sendMessage}
              disabled={!inputMessage.trim() || isLoading}
              className="bg-orange-500 hover:bg-orange-600 text-white rounded-lg px-4"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>

          {/* Quick Actions */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInputMessage("What's the GTO play here?")}
              className="bg-gray-800/30 text-gray-300 border-gray-700 hover:border-orange-500 hover:bg-gray-700 text-xs transition-all duration-200"
            >
              GTO Analysis
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInputMessage("How can I exploit this opponent?")}
              className="bg-gray-800/30 text-gray-300 border-gray-700 hover:border-orange-500 hover:bg-gray-700 text-xs transition-all duration-200"
            >
              Exploit Strategy
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

async function generateAIResponse(
  userMessage: string,
  gameState: any,
): Promise<{ content: string; category: "hint" | "analysis" | "strategy" }> {
  await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 2000))

  const responses = {
    gto: {
      content:
        "From a GTO perspective, this spot calls for a mixed strategy. With your hand strength and position, you should be betting about 65% of the time for value and protection, and checking 35% for pot control and to realize equity.",
      category: "analysis" as const,
    },
    exploit: {
      content:
        "Against this opponent's tendencies, I'd recommend an exploitative approach. They're folding too much to aggression, so we can profitably bluff more frequently than GTO suggests. Consider betting wider for value and increasing your bluff frequency.",
      category: "strategy" as const,
    },
    odds: {
      content:
        "The pot is offering you 2:1 odds, so you need about 33% equity to make this call profitable. Based on your hand and the board texture, you have approximately 38% equity, making this a profitable call both from GTO and exploitative perspectives.",
      category: "analysis" as const,
    },
    position: {
      content:
        "Position is crucial in both GTO and exploitative play. In late position, you can play a wider range and apply more pressure. Early position requires tighter ranges but allows for stronger value betting when you do enter pots.",
      category: "strategy" as const,
    },
    default: {
      content:
        "Great question! The key to improving at poker is understanding when to stick to GTO fundamentals and when to deviate exploitatively. Focus on solid fundamentals first, then learn to identify and exploit opponent weaknesses.",
      category: "hint" as const,
    },
  }

  const lowerMessage = userMessage.toLowerCase()

  if (lowerMessage.includes("gto") || lowerMessage.includes("optimal")) {
    return responses.gto
  } else if (lowerMessage.includes("exploit") || lowerMessage.includes("opponent")) {
    return responses.exploit
  } else if (lowerMessage.includes("odds") || lowerMessage.includes("pot")) {
    return responses.odds
  } else if (lowerMessage.includes("position")) {
    return responses.position
  } else {
    return responses.default
  }
}
