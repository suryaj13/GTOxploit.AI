"""Main poker game engine orchestrating all game logic."""

from typing import List, Optional, Dict, Any
from uuid import uuid4

from ..models.game import (
    GameState, Player, GamePhase, PlayerAction, GameAction,
    HandResult, GameSettings, Card, PlayStyle
)
from .deck_manager import DeckManager
from .hand_evaluator import HandEvaluator


class GameEngine:
    """Main poker game engine."""

    def __init__(self, settings: GameSettings):
        """Initialize game engine with settings."""
        self.settings = settings
        self.deck_manager = DeckManager()
        self.game_state = self._initialize_game_state()

    def _initialize_game_state(self) -> GameState:
        """Initialize a new game state."""
        return GameState(
            id=str(uuid4()),
            phase=GamePhase.PREFLOP,
            players=[],
            community_cards=[],
            pot=0,
            current_bet=0,
            min_raise=self.settings.big_blind,
            dealer_position=0,
            small_blind_position=1,
            big_blind_position=2,
            current_player_index=0,
            action_history=[],
            hand_number=1,
            is_hand_complete=False,
            winners=[],
            small_blind=self.settings.small_blind,
            big_blind=self.settings.big_blind
        )

    # Game Setup Methods
    def add_player(self, name: str, chips: int, is_bot: bool = False, 
                   play_style: Optional[PlayStyle] = None) -> str:
        """Add a player to the game."""
        if len(self.game_state.players) >= self.settings.max_players:
            raise ValueError("Game is full")

        player = Player(
            name=name,
            chips=chips,
            position=len(self.game_state.players),
            is_bot=is_bot,
            play_style=play_style
        )

        self.game_state.players.append(player)
        return player.id

    def remove_player(self, player_id: str) -> None:
        """Remove a player from the game."""
        self.game_state.players = [
            p for p in self.game_state.players if p.id != player_id
        ]
        self._update_positions()

    def _update_positions(self) -> None:
        """Update player positions after player removal."""
        for i, player in enumerate(self.game_state.players):
            player.position = i

    # Utility Methods
    def get_game_state(self) -> GameState:
        """Get the current game state."""
        return self.game_state

    def get_player(self, player_id: str) -> Optional[Player]:
        """Get a player by ID."""
        return self.game_state.get_player(player_id)

    def can_player_act(self, player_id: str) -> bool:
        """Check if a player can currently act."""
        current_player = self.game_state.current_player
        return (current_player is not None and 
                current_player.id == player_id and 
                current_player.can_act())

    def get_valid_actions(self, player_id: str) -> List[PlayerAction]:
        """Get valid actions for a player."""
        player = self.get_player(player_id)
        if not player or not player.can_act():
            return []

        call_amount = self.game_state.current_bet - player.current_bet
        actions = [PlayerAction.FOLD]

        if call_amount == 0:
            actions.append(PlayerAction.CHECK)
        else:
            if player.chips >= call_amount:
                actions.append(PlayerAction.CALL)

        if player.chips > call_amount:
            actions.append(PlayerAction.RAISE)

        if player.chips > 0:
            actions.append(PlayerAction.ALL_IN)

        return actions

    def is_hand_in_progress(self) -> bool:
        """Check if a hand is currently in progress."""
        return not self.game_state.is_hand_complete and len(self.game_state.players) >= 2

    def get_call_amount(self, player_id: str) -> int:
        """Get the amount a player needs to call."""
        player = self.get_player(player_id)
        if not player:
            return 0
        return max(0, self.game_state.current_bet - player.current_bet)

    def get_min_raise_amount(self, player_id: str) -> int:
        """Get the minimum raise amount for a player."""
        call_amount = self.get_call_amount(player_id)
        return call_amount + self.game_state.min_raise

    # Hand Management  
    def start_new_hand(self) -> None:
        """Start a new poker hand."""
        if len(self.game_state.players) < 2:
            raise ValueError("Need at least 2 players to start a hand")

        self._reset_hand_state()
        self._post_blinds()
        self._deal_hole_cards()
        self._set_action_to_first_player()

    def _reset_hand_state(self) -> None:
        """Reset all state for a new hand."""
        self.deck_manager.reset()
        
        # Reset game state
        self.game_state.community_cards = []
        self.game_state.pot = 0
        self.game_state.current_bet = self.settings.big_blind
        self.game_state.min_raise = self.settings.big_blind
        self.game_state.phase = GamePhase.PREFLOP
        self.game_state.action_history = []
        self.game_state.is_hand_complete = False
        self.game_state.winners = []

        # Reset all players
        for player in self.game_state.players:
            player.reset_for_new_hand()

        # Move dealer button
        num_players = len(self.game_state.players)
        self.game_state.dealer_position = (self.game_state.dealer_position + 1) % num_players
        self._update_blind_positions()

    def _update_blind_positions(self) -> None:
        """Update small blind and big blind positions."""
        num_players = len(self.game_state.players)
        
        if num_players == 2:
            # Heads up: dealer is small blind
            self.game_state.small_blind_position = self.game_state.dealer_position
            self.game_state.big_blind_position = (self.game_state.dealer_position + 1) % num_players
        else:
            self.game_state.small_blind_position = (self.game_state.dealer_position + 1) % num_players
            self.game_state.big_blind_position = (self.game_state.dealer_position + 2) % num_players

    def _post_blinds(self) -> None:
        """Post small blind and big blind."""
        small_blind_player = self.game_state.players[self.game_state.small_blind_position]
        big_blind_player = self.game_state.players[self.game_state.big_blind_position]

        # Post small blind
        small_blind_amount = min(self.settings.small_blind, small_blind_player.chips)
        small_blind_player.chips -= small_blind_amount
        small_blind_player.current_bet = small_blind_amount
        small_blind_player.total_bet_this_round = small_blind_amount
        self.game_state.pot += small_blind_amount

        # Post big blind
        big_blind_amount = min(self.settings.big_blind, big_blind_player.chips)
        big_blind_player.chips -= big_blind_amount
        big_blind_player.current_bet = big_blind_amount
        big_blind_player.total_bet_this_round = big_blind_amount
        self.game_state.pot += big_blind_amount

        # Check for all-in situations
        if small_blind_player.chips == 0:
            small_blind_player.is_all_in = True
        if big_blind_player.chips == 0:
            big_blind_player.is_all_in = True

    def _deal_hole_cards(self) -> None:
        """Deal 2 hole cards to each player."""
        for _ in range(2):  # Deal 2 cards to each player
            for player in self.game_state.players:
                card = self.deck_manager.deal_card()
                if card:
                    player.cards.append(card)

    def _set_action_to_first_player(self) -> None:
        """Set action to the first player to act."""
        if self.game_state.phase == GamePhase.PREFLOP:
            # Preflop: action starts with player after big blind
            self.game_state.current_player_index = (
                self.game_state.big_blind_position + 1
            ) % len(self.game_state.players)
        else:
            # Post-flop: action starts with small blind
            self.game_state.current_player_index = self.game_state.small_blind_position

        self._move_to_next_active_player()

    def _move_to_next_active_player(self) -> None:
        """Move action to the next active player."""
        attempts = 0
        while attempts < len(self.game_state.players):
            self.game_state.current_player_index = (
                self.game_state.current_player_index + 1
            ) % len(self.game_state.players)
            
            current_player = self.game_state.current_player
            if current_player and current_player.can_act():
                break
                
            attempts += 1
        
        if attempts >= len(self.game_state.players):
            raise RuntimeError("No active players found")

    # Player Actions
    def process_player_action(self, player_id: str, action: PlayerAction, 
                            amount: Optional[int] = None) -> bool:
        """Process a player's action."""
        player = self.game_state.get_player(player_id)
        if not player:
            raise ValueError("Player not found")

        current_player = self.game_state.current_player
        if not current_player or current_player.id != player_id:
            raise ValueError("Not player's turn")

        if not player.can_act():
            raise ValueError("Player cannot act")

        # Execute the action
        if not self._execute_action(player, action, amount):
            return False

        # Record the action
        self._record_action(player_id, action, amount)

        # Mark player as having acted
        player.has_acted = True

        # Check if betting round is complete
        if self._is_betting_round_complete():
            self._complete_betting_round()
        else:
            self._move_to_next_active_player()

        return True

    def _execute_action(self, player: Player, action: PlayerAction, 
                       amount: Optional[int] = None) -> bool:
        """Execute a specific player action."""
        call_amount = self.game_state.current_bet - player.current_bet

        if action == PlayerAction.FOLD:
            player.is_folded = True
            return True

        elif action == PlayerAction.CHECK:
            if call_amount > 0:
                raise ValueError("Cannot check when there's a bet to call")
            return True

        elif action == PlayerAction.CALL:
            if call_amount <= 0:
                raise ValueError("Nothing to call")
            return self._process_bet(player, call_amount)

        elif action == PlayerAction.RAISE:
            if not amount or amount < self.game_state.min_raise:
                raise ValueError(f"Raise must be at least {self.game_state.min_raise}")
            total_bet = call_amount + amount
            return self._process_bet(player, total_bet)

        elif action == PlayerAction.ALL_IN:
            return self._process_bet(player, player.chips)

        else:
            raise ValueError("Invalid action")

    def _process_bet(self, player: Player, amount: int) -> bool:
        """Process a betting action."""
        actual_amount = min(amount, player.chips)
        
        player.chips -= actual_amount
        player.current_bet += actual_amount
        player.total_bet_this_round += actual_amount
        self.game_state.pot += actual_amount

        if player.chips == 0:
            player.is_all_in = True

        # Update current bet and min raise if this is a raise
        if player.current_bet > self.game_state.current_bet:
            raise_amount = player.current_bet - self.game_state.current_bet
            self.game_state.current_bet = player.current_bet
            self.game_state.min_raise = raise_amount

            # Reset has_acted for all other players (except folded/all-in)
            for p in self.game_state.players:
                if p.id != player.id and p.can_act():
                    p.has_acted = False

        return True

    def _is_betting_round_complete(self) -> bool:
        """Check if the current betting round is complete."""
        active_players = self.game_state.active_players
        
        # Only one player left
        if len(active_players) <= 1:
            return True

        # All active players have acted and either:
        # - Are all-in, or
        # - Have matching bets
        return all(
            player.has_acted and (
                player.is_all_in or 
                player.current_bet == self.game_state.current_bet
            )
            for player in active_players
        )

    def _complete_betting_round(self) -> None:
        """Complete the current betting round."""
        # Reset for next round
        for player in self.game_state.players:
            player.has_acted = False
            player.current_bet = 0  # Reset for next betting round

        active_players = self.game_state.active_players

        # Check for hand completion
        if len(active_players) == 1:
            self._complete_hand()
            return

        # All remaining players are all-in
        if all(p.is_all_in for p in active_players):
            self._deal_remaining_community_cards()
            self._complete_hand()
            return

        # Move to next phase
        self._advance_game_phase()

    def _advance_game_phase(self) -> None:
        """Advance to the next game phase."""
        if self.game_state.phase == GamePhase.PREFLOP:
            self.game_state.phase = GamePhase.FLOP
            self._deal_flop()
        elif self.game_state.phase == GamePhase.FLOP:
            self.game_state.phase = GamePhase.TURN
            self._deal_turn()
        elif self.game_state.phase == GamePhase.TURN:
            self.game_state.phase = GamePhase.RIVER
            self._deal_river()
        elif self.game_state.phase == GamePhase.RIVER:
            self.game_state.phase = GamePhase.SHOWDOWN
            self._complete_hand()
            return

        # Reset betting for new phase
        self.game_state.current_bet = 0
        self.game_state.min_raise = self.settings.big_blind
        self._set_action_to_first_player()

    def _deal_flop(self) -> None:
        """Deal the flop (3 community cards)."""
        self.deck_manager.deal_card()  # Burn card
        
        for _ in range(3):
            card = self.deck_manager.deal_card()
            if card:
                self.game_state.community_cards.append(card)

    def _deal_turn(self) -> None:
        """Deal the turn (1 community card)."""
        self.deck_manager.deal_card()  # Burn card
        
        card = self.deck_manager.deal_card()
        if card:
            self.game_state.community_cards.append(card)

    def _deal_river(self) -> None:
        """Deal the river (1 community card)."""
        self.deck_manager.deal_card()  # Burn card
        
        card = self.deck_manager.deal_card()
        if card:
            self.game_state.community_cards.append(card)

    def _deal_remaining_community_cards(self) -> None:
        """Deal remaining community cards when all players are all-in."""
        while len(self.game_state.community_cards) < 5:
            if len(self.game_state.community_cards) == 0:
                self._deal_flop()
            elif len(self.game_state.community_cards) == 3:
                self._deal_turn()
            elif len(self.game_state.community_cards) == 4:
                self._deal_river()
            else:
                break

    def _complete_hand(self) -> None:
        """Complete the current hand."""
        self.game_state.phase = GamePhase.SHOWDOWN
        self.game_state.is_hand_complete = True
        
        result = self._determine_winners()
        self._distribute_pot(result)
        self.game_state.hand_number += 1

    def _determine_winners(self) -> HandResult:
        """Determine the winner(s) of the hand."""
        active_players = self.game_state.active_players
        
        if len(active_players) == 1:
            # Only one player remaining
            return HandResult(
                winners=active_players,
                pot_distribution=[{"player_id": active_players[0].id, "amount": self.game_state.pot}],
                final_hands=[]
            )

        # Evaluate all hands
        hands_with_players = []
        for player in active_players:
            hand = HandEvaluator.get_best_hand(player.cards + self.game_state.community_cards)
            hands_with_players.append({"player": player, "hand": hand})

        # Find the best hand(s)
        hands_with_players.sort(
            key=lambda x: x["hand"].score, 
            reverse=True
        )

        best_score = hands_with_players[0]["hand"].score
        winners = [
            hp["player"] for hp in hands_with_players 
            if hp["hand"].score == best_score
        ]

        # Calculate pot distribution (split pot if tie)
        win_amount = self.game_state.pot // len(winners)
        pot_distribution = [
            {"player_id": winner.id, "amount": win_amount}
            for winner in winners
        ]

        final_hands = [
            {"player_id": hp["player"].id, "hand_ranking": hp["hand"]}
            for hp in hands_with_players
        ]

        return HandResult(
            winners=winners,
            pot_distribution=pot_distribution,
            final_hands=final_hands
        )

    def _distribute_pot(self, result: HandResult) -> None:
        """Distribute the pot to winners."""
        self.game_state.winners = result.winners

        # Distribute chips to winners
        for distribution in result.pot_distribution:
            player = self.game_state.get_player(distribution["player_id"])
            if player:
                player.chips += distribution["amount"]

        # Store hand strengths for display
        for final_hand in result.final_hands:
            player = self.game_state.get_player(final_hand["player_id"])
            if player:
                player.hand_strength = final_hand["hand_ranking"]

    def _record_action(self, player_id: str, action: PlayerAction, 
                      amount: Optional[int] = None) -> None:
        """Record a player action in the history."""
        game_action = GameAction(
            player_id=player_id,
            action=action,
            amount=amount,
            game_phase=self.game_state.phase
        )
        self.game_state.action_history.append(game_action)
