#!/usr/bin/env python3

"""Minimal FastAPI server to test create_game endpoint."""

import sys
sys.path.insert(0, '.')

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
import json

from app.models.game import GameSettings
from app.engine.game_engine import GameEngine

app = FastAPI(title="GTOxploit.AI Poker Backend")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Store games in memory
games = {}
# Store WebSocket connections
websocket_connections = {}

class CreateGameRequest(BaseModel):
    """Request to create a new game."""
    small_blind: int = 5
    big_blind: int = 10
    max_players: int = 6

class GameResponse(BaseModel):
    """Game state response."""
    success: bool
    message: str
    game_state: dict = None
    error: str = None

class JoinGameRequest(BaseModel):
    """Request to join a game."""
    player_name: str
    chips: int = 1000
    is_bot: bool = False
    play_style: str = None

class PlayerActionRequest(BaseModel):
    """Request for player action."""
    action: str
    amount: int = None

class ValidActionsResponse(BaseModel):
    """Valid actions response."""
    valid_actions: list[str]
    can_act: bool
    call_amount: int
    min_raise: int

@app.get("/")
async def root():
    """Health check endpoint."""
    return {"message": "GTOxploit.AI Poker Backend is running!"}

@app.post("/games", response_model=GameResponse)
async def create_game(request: CreateGameRequest):
    """Create a new poker game."""
    try:
        print(f"Received request: {request}")
        
        settings = GameSettings(
            small_blind=request.small_blind,
            big_blind=request.big_blind,
            max_players=request.max_players
        )
        print(f"Settings created: {settings}")
        
        game_engine = GameEngine(settings)
        print(f"GameEngine created: {type(game_engine)}")
        print(f"Has get_game_state: {hasattr(game_engine, 'get_game_state')}")
        
        game_state = game_engine.get_game_state()
        print(f"Game state retrieved: {game_state.id}")
        
        game_id = game_state.id
        games[game_id] = game_engine
        
        return GameResponse(
            success=True,
            message="Game created successfully",
            game_state=game_state.model_dump()
        )
    
    except Exception as e:
        print(f"Error in create_game: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/games/{game_id}/join", response_model=GameResponse)
async def join_game(game_id: str, request: JoinGameRequest):
    """Join an existing game."""
    try:
        if game_id not in games:
            raise HTTPException(status_code=404, detail="Game not found")
        
        game_engine = games[game_id]
        
        # Add player to the game
        from app.models.game import PlayStyle
        
        play_style = None
        if request.play_style:
            play_style = PlayStyle(request.play_style)
        
        player_id = game_engine.add_player(
            name=request.player_name,
            chips=request.chips,
            is_bot=request.is_bot,
            play_style=play_style
        )
        game_state = game_engine.get_game_state()
        
        return GameResponse(
            success=True,
            message=f"Player {request.player_name} joined successfully",
            game_state=game_state.model_dump()
        )
        
    except Exception as e:
        print(f"Error in join_game: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/games/{game_id}/start", response_model=GameResponse)
async def start_hand(game_id: str):
    """Start a new hand."""
    try:
        if game_id not in games:
            raise HTTPException(status_code=404, detail="Game not found")
        
        game_engine = games[game_id]
        game_engine.start_new_hand()
        
        # Process bot actions if the first player to act is a bot
        await process_bot_actions(game_engine)
        
        game_state = game_engine.get_game_state()
        
        return GameResponse(
            success=True,
            message="Hand started successfully",
            game_state=game_state.model_dump()
        )
        
    except Exception as e:
        print(f"Error in start_hand: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/games/{game_id}")
async def get_game_state(game_id: str):
    """Get current game state."""
    try:
        if game_id not in games:
            raise HTTPException(status_code=404, detail="Game not found")
        
        game_engine = games[game_id]
        game_state = game_engine.get_game_state()
        
        return GameResponse(
            success=True,
            message="Game state retrieved",
            game_state=game_state.model_dump()
        )
        
    except Exception as e:
        print(f"Error in get_game_state: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/games/{game_id}/action/{player_id}", response_model=GameResponse)
async def player_action(game_id: str, player_id: str, request: PlayerActionRequest):
    """Process player action."""
    try:
        if game_id not in games:
            raise HTTPException(status_code=404, detail="Game not found")
        
        game_engine = games[game_id]
        
        from app.models.game import PlayerAction
        action = PlayerAction(request.action)
        
        # Process the human player's action
        game_engine.process_player_action(player_id, action, request.amount)
        
        # Process bot actions automatically
        await process_bot_actions(game_engine)
        
        game_state = game_engine.get_game_state()
        
        return GameResponse(
            success=True,
            message=f"Action {request.action} processed",
            game_state=game_state.model_dump()
        )
        
    except Exception as e:
        print(f"Error in player_action: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/games/{game_id}/player/{player_id}/actions")
async def get_valid_actions(game_id: str, player_id: str):
    """Get valid actions for a player."""
    try:
        if game_id not in games:
            raise HTTPException(status_code=404, detail="Game not found")
        
        game_engine = games[game_id]
        valid_actions = game_engine.get_valid_actions(player_id)
        call_amount = game_engine.get_call_amount(player_id)
        min_raise = game_engine.get_min_raise_amount(player_id)
        can_act = game_engine.can_player_act(player_id)
        
        return ValidActionsResponse(
            valid_actions=[action.value for action in valid_actions],
            can_act=can_act,
            call_amount=call_amount,
            min_raise=min_raise
        )
        
    except Exception as e:
        print(f"Error in get_valid_actions: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=str(e))

@app.websocket("/ws/{game_id}")
async def websocket_endpoint(websocket: WebSocket, game_id: str):
    """WebSocket endpoint for real-time game updates."""
    await websocket.accept()
    
    # Store the connection
    if game_id not in websocket_connections:
        websocket_connections[game_id] = []
    websocket_connections[game_id].append(websocket)
    
    try:
        while True:
            # Wait for messages (keep connection alive)
            data = await websocket.receive_text()
            # Echo back for now (could be used for player actions)
            await websocket.send_text(f"Echo: {data}")
    except WebSocketDisconnect:
        # Remove connection when client disconnects
        if game_id in websocket_connections:
            websocket_connections[game_id].remove(websocket)
            if not websocket_connections[game_id]:
                del websocket_connections[game_id]

async def process_bot_actions(game_engine):
    """Process bot actions automatically until it's a human player's turn."""
    from app.ai.bot_ai import BotAI
    
    max_iterations = 10  # Prevent infinite loops
    iterations = 0
    
    while iterations < max_iterations:
        game_state = game_engine.get_game_state()
        current_player = game_state.current_player
        
        # If no current player or hand is complete, stop
        if not current_player or game_state.is_hand_complete:
            break
            
        # If it's a human player's turn, stop
        if not current_player.is_bot:
            break
            
        # If bot can't act, stop
        if not current_player.can_act():
            break
            
        print(f"Processing bot action for {current_player.name}")
        
        # Get bot decision
        from app.models.game import PlayStyle
        play_style = current_player.play_style or PlayStyle.TIGHT_AGGRESSIVE
        bot_ai = BotAI(play_style)
        bot_decision = bot_ai.make_decision(
            player=current_player,
            game_state=game_state
        )
        
        print(f"Bot {current_player.name} decision: {bot_decision.action} {bot_decision.amount or ''}")
        
        # Process bot action
        game_engine.process_player_action(
            current_player.id, 
            bot_decision.action, 
            bot_decision.amount
        )
        
        iterations += 1
        
        # Small delay to make bot actions visible
        import asyncio
        await asyncio.sleep(0.5)

async def broadcast_game_update(game_id: str, data: dict):
    """Broadcast game state updates to all connected clients."""
    if game_id in websocket_connections:
        message = json.dumps(data)
        for websocket in websocket_connections[game_id][:]:  # Copy to avoid modification during iteration
            try:
                await websocket.send_text(message)
            except:
                # Remove broken connections
                websocket_connections[game_id].remove(websocket)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=False) 