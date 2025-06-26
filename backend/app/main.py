"""Main FastAPI application for GTOxploit.AI backend."""

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Optional
import json
import asyncio

from app.models.game import GameSettings, PlayerAction, PlayStyle
from app.engine.game_engine import GameEngine


# Initialize FastAPI app
app = FastAPI(
    title="GTOxploit.AI Poker Backend",
    description="Advanced poker training platform backend",
    version="1.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],  # Frontend URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory game storage (in production, use Redis or database)
games: Dict[str, GameEngine] = {}
connected_clients: Dict[str, WebSocket] = {}


# Request/Response Models
class CreateGameRequest(BaseModel):
    """Request to create a new game."""
    small_blind: int = 5
    big_blind: int = 10
    max_players: int = 6


class JoinGameRequest(BaseModel):
    """Request to join a game."""
    player_name: str
    chips: int = 1000
    is_bot: bool = False
    play_style: Optional[PlayStyle] = None


class PlayerActionRequest(BaseModel):
    """Request for player action."""
    action: PlayerAction
    amount: Optional[int] = None


class GameResponse(BaseModel):
    """Game state response."""
    success: bool
    message: str
    game_state: Optional[dict] = None
    error: Optional[str] = None


# REST API Endpoints
@app.get("/")
async def root():
    """Health check endpoint."""
    return {"message": "GTOxploit.AI Poker Backend is running!"}


@app.post("/games", response_model=GameResponse)
async def create_game(request: CreateGameRequest):
    """Create a new poker game."""
    try:
        settings = GameSettings(
            small_blind=request.small_blind,
            big_blind=request.big_blind,
            max_players=request.max_players
        )
        
        game_engine = GameEngine(settings)
        game_id = game_engine.get_game_state().id
        games[game_id] = game_engine
        
        return GameResponse(
            success=True,
            message="Game created successfully",
            game_state=game_engine.get_game_state().model_dump()
        )
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/games/{game_id}/join", response_model=GameResponse)
async def join_game(game_id: str, request: JoinGameRequest):
    """Join an existing game."""
    if game_id not in games:
        raise HTTPException(status_code=404, detail="Game not found")
    
    try:
        game_engine = games[game_id]
        player_id = game_engine.add_player(
            name=request.player_name,
            chips=request.chips,
            is_bot=request.is_bot,
            play_style=request.play_style
        )
        
        # Notify all connected clients
        await broadcast_game_update(game_id, "player_joined", {
            "player_id": player_id,
            "player_name": request.player_name
        })
        
        return GameResponse(
            success=True,
            message=f"Player {request.player_name} joined successfully",
            game_state=game_engine.get_game_state().model_dump()
        )
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/games/{game_id}/start", response_model=GameResponse)
async def start_hand(game_id: str):
    """Start a new hand in the game."""
    if game_id not in games:
        raise HTTPException(status_code=404, detail="Game not found")
    
    try:
        game_engine = games[game_id]
        game_engine.start_new_hand()
        
        # Notify all connected clients
        await broadcast_game_update(game_id, "hand_started", {
            "hand_number": game_engine.get_game_state().hand_number
        })
        
        return GameResponse(
            success=True,
            message="New hand started",
            game_state=game_engine.get_game_state().model_dump()
        )
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/games/{game_id}/action/{player_id}", response_model=GameResponse)
async def player_action(game_id: str, player_id: str, request: PlayerActionRequest):
    """Process a player action."""
    if game_id not in games:
        raise HTTPException(status_code=404, detail="Game not found")
    
    try:
        game_engine = games[game_id]
        success = game_engine.process_player_action(
            player_id=player_id,
            action=request.action,
            amount=request.amount
        )
        
        if success:
            # Notify all connected clients
            await broadcast_game_update(game_id, "player_action", {
                "player_id": player_id,
                "action": request.action.value,
                "amount": request.amount
            })
            
            return GameResponse(
                success=True,
                message="Action processed successfully",
                game_state=game_engine.get_game_state().model_dump()
            )
        else:
            return GameResponse(
                success=False,
                message="Action failed to process",
                error="Invalid action"
            )
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/games/{game_id}", response_model=GameResponse)
async def get_game_state(game_id: str):
    """Get current game state."""
    if game_id not in games:
        raise HTTPException(status_code=404, detail="Game not found")
    
    game_engine = games[game_id]
    return GameResponse(
        success=True,
        message="Game state retrieved",
        game_state=game_engine.get_game_state().model_dump()
    )


@app.get("/games/{game_id}/player/{player_id}/actions")
async def get_valid_actions(game_id: str, player_id: str):
    """Get valid actions for a player."""
    if game_id not in games:
        raise HTTPException(status_code=404, detail="Game not found")
    
    game_engine = games[game_id]
    valid_actions = game_engine.get_valid_actions(player_id)
    
    return {
        "valid_actions": [action.value for action in valid_actions],
        "can_act": game_engine.can_player_act(player_id),
        "call_amount": game_engine.get_call_amount(player_id),
        "min_raise": game_engine.get_min_raise_amount(player_id)
    }


# WebSocket Connection Manager
class ConnectionManager:
    """Manages WebSocket connections."""
    
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}
    
    async def connect(self, websocket: WebSocket, game_id: str):
        """Connect a client to a game."""
        await websocket.accept()
        if game_id not in self.active_connections:
            self.active_connections[game_id] = []
        self.active_connections[game_id].append(websocket)
    
    def disconnect(self, websocket: WebSocket, game_id: str):
        """Disconnect a client from a game."""
        if game_id in self.active_connections:
            self.active_connections[game_id].remove(websocket)
    
    async def send_to_game(self, message: str, game_id: str):
        """Send message to all clients in a game."""
        if game_id in self.active_connections:
            disconnected = []
            for connection in self.active_connections[game_id]:
                try:
                    await connection.send_text(message)
                except:
                    disconnected.append(connection)
            
            # Remove disconnected clients
            for conn in disconnected:
                self.active_connections[game_id].remove(conn)


manager = ConnectionManager()


@app.websocket("/ws/{game_id}")
async def websocket_endpoint(websocket: WebSocket, game_id: str):
    """WebSocket endpoint for real-time game updates."""
    await manager.connect(websocket, game_id)
    
    try:
        while True:
            # Keep connection alive and listen for messages
            data = await websocket.receive_text()
            
            # Echo back for heartbeat
            await websocket.send_text(json.dumps({
                "type": "heartbeat",
                "timestamp": str(asyncio.get_event_loop().time())
            }))
    
    except WebSocketDisconnect:
        manager.disconnect(websocket, game_id)


async def broadcast_game_update(game_id: str, event_type: str, data: dict):
    """Broadcast game updates to all connected clients."""
    message = json.dumps({
        "type": event_type,
        "game_id": game_id,
        "data": data,
        "timestamp": str(asyncio.get_event_loop().time())
    })
    
    await manager.send_to_game(message, game_id)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000) 