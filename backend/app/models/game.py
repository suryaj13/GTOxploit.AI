"""Game models and data structures for poker engine."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import List, Optional, Dict, Any
from uuid import uuid4

from pydantic import BaseModel, Field


class Suit(str, Enum):
    """Card suits."""
    HEARTS = "hearts"
    DIAMONDS = "diamonds"
    CLUBS = "clubs"
    SPADES = "spades"


class PlayStyle(str, Enum):
    """Bot playing styles."""
    TIGHT_PASSIVE = "tight-passive"
    LOOSE_PASSIVE = "loose-passive"
    TIGHT_AGGRESSIVE = "tight-aggressive"
    LOOSE_AGGRESSIVE = "loose-aggressive"
    GTO_PRO = "gto-pro"


class GamePhase(str, Enum):
    """Game phases in poker."""
    PREFLOP = "preflop"
    FLOP = "flop"
    TURN = "turn"
    RIVER = "river"
    SHOWDOWN = "showdown"


class PlayerAction(str, Enum):
    """Available player actions."""
    FOLD = "fold"
    CALL = "call"
    RAISE = "raise"
    CHECK = "check"
    ALL_IN = "all-in"


class Card(BaseModel):
    """Playing card model."""
    suit: Suit
    rank: str
    value: int = Field(..., ge=2, le=14)

    def __str__(self) -> str:
        return f"{self.rank}{self.suit.value[0].upper()}"

    def __repr__(self) -> str:
        return f"Card({self.rank}, {self.suit.value})"


class HandRanking(BaseModel):
    """Hand ranking with comparison score."""
    rank: int = Field(..., ge=0, le=10)
    name: str
    cards: List[Card]
    score: int = Field(default=0)

    def __str__(self) -> str:
        return f"{self.name} ({', '.join(str(card) for card in self.cards)})"


class Player(BaseModel):
    """Player model."""
    id: str = Field(default_factory=lambda: str(uuid4()))
    name: str
    chips: int = Field(..., ge=0)
    cards: List[Card] = Field(default_factory=list)
    position: int = Field(..., ge=0)
    is_bot: bool = False
    play_style: Optional[PlayStyle] = None
    current_bet: int = Field(default=0, ge=0)
    has_acted: bool = False
    is_folded: bool = False
    is_all_in: bool = False
    total_bet_this_round: int = Field(default=0, ge=0)
    hand_strength: Optional[HandRanking] = None

    def reset_for_new_hand(self) -> None:
        """Reset player state for a new hand."""
        self.cards = []
        self.current_bet = 0
        self.has_acted = False
        self.is_folded = False
        self.is_all_in = False
        self.total_bet_this_round = 0
        self.hand_strength = None

    def can_act(self) -> bool:
        """Check if player can take an action."""
        return not self.is_folded and not self.is_all_in

    def __str__(self) -> str:
        return f"{self.name} (${self.chips})"


class GameAction(BaseModel):
    """Game action record."""
    player_id: str
    action: PlayerAction
    amount: Optional[int] = None
    timestamp: datetime = Field(default_factory=datetime.now)
    game_phase: GamePhase

    def __str__(self) -> str:
        if self.amount:
            return f"{self.action.value} ${self.amount}"
        return self.action.value


class GameState(BaseModel):
    """Complete game state."""
    id: str = Field(default_factory=lambda: str(uuid4()))
    phase: GamePhase = GamePhase.PREFLOP
    players: List[Player] = Field(default_factory=list)
    community_cards: List[Card] = Field(default_factory=list)
    pot: int = Field(default=0, ge=0)
    current_bet: int = Field(default=0, ge=0)
    min_raise: int = Field(default=0, ge=0)
    dealer_position: int = Field(default=0, ge=0)
    small_blind_position: int = Field(default=1, ge=0)
    big_blind_position: int = Field(default=2, ge=0)
    current_player_index: int = Field(default=0, ge=0)
    action_history: List[GameAction] = Field(default_factory=list)
    hand_number: int = Field(default=1, ge=1)
    is_hand_complete: bool = False
    winners: List[Player] = Field(default_factory=list)
    small_blind: int = Field(default=5, ge=1)
    big_blind: int = Field(default=10, ge=1)

    @property
    def active_players(self) -> List[Player]:
        """Get players who haven't folded."""
        return [p for p in self.players if not p.is_folded]

    @property
    def current_player(self) -> Optional[Player]:
        """Get the current player to act."""
        if 0 <= self.current_player_index < len(self.players):
            return self.players[self.current_player_index]
        return None

    def get_player(self, player_id: str) -> Optional[Player]:
        """Get player by ID."""
        return next((p for p in self.players if p.id == player_id), None)


class BotDecision(BaseModel):
    """Bot AI decision with reasoning."""
    action: PlayerAction
    amount: Optional[int] = None
    reasoning: str
    confidence: float = Field(..., ge=0.0, le=1.0)


class GameSettings(BaseModel):
    """Game configuration settings."""
    small_blind: int = Field(default=5, ge=1)
    big_blind: int = Field(default=10, ge=1)
    max_players: int = Field(default=9, ge=2, le=10)
    bot_difficulty: str = Field(default="medium")
    time_limit: Optional[int] = Field(default=None, ge=1)


class HandResult(BaseModel):
    """Hand completion result."""
    winners: List[Player]
    pot_distribution: List[Dict[str, Any]]
    final_hands: List[Dict[str, Any]]


class GameEvent(BaseModel):
    """Game event for real-time updates."""
    type: str
    data: Dict[str, Any]
    timestamp: datetime = Field(default_factory=datetime.now) 