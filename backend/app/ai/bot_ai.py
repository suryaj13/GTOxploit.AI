"""Advanced bot AI for poker decision making."""

import random
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass

from ..models.game import (
    Player, GameState, PlayerAction, PlayStyle, Card, GamePhase,
    BotDecision, HandRanking
)
from ..engine.hand_evaluator import HandEvaluator


@dataclass
class HandStrengthInfo:
    """Information about hand strength."""
    strength: float  # 0-1 scale
    category: str    # "weak", "medium", "strong", "premium"
    description: str


class BotAI:
    """Advanced bot AI with different playing styles."""

    def __init__(self, play_style: PlayStyle):
        """Initialize bot AI with playing style."""
        self.play_style = play_style
        self.aggression_factor = self._get_aggression_factor()
        self.tightness_factor = self._get_tightness_factor()
        self.bluff_frequency = self._get_bluff_frequency()

    def _get_aggression_factor(self) -> float:
        """Get aggression factor based on playing style."""
        aggression_map = {
            PlayStyle.TIGHT_PASSIVE: 0.2,
            PlayStyle.LOOSE_PASSIVE: 0.3,
            PlayStyle.TIGHT_AGGRESSIVE: 0.8,
            PlayStyle.LOOSE_AGGRESSIVE: 0.9,
            PlayStyle.GTO_PRO: 0.6
        }
        return aggression_map.get(self.play_style, 0.5)

    def _get_tightness_factor(self) -> float:
        """Get tightness factor based on playing style."""
        tightness_map = {
            PlayStyle.TIGHT_PASSIVE: 0.8,
            PlayStyle.LOOSE_PASSIVE: 0.3,
            PlayStyle.TIGHT_AGGRESSIVE: 0.7,
            PlayStyle.LOOSE_AGGRESSIVE: 0.2,
            PlayStyle.GTO_PRO: 0.5
        }
        return tightness_map.get(self.play_style, 0.5)

    def _get_bluff_frequency(self) -> float:
        """Get bluff frequency based on playing style."""
        bluff_map = {
            PlayStyle.TIGHT_PASSIVE: 0.05,
            PlayStyle.LOOSE_PASSIVE: 0.1,
            PlayStyle.TIGHT_AGGRESSIVE: 0.15,
            PlayStyle.LOOSE_AGGRESSIVE: 0.25,
            PlayStyle.GTO_PRO: 0.12
        }
        return bluff_map.get(self.play_style, 0.1)

    def make_decision(self, player: Player, game_state: GameState) -> BotDecision:
        """Make a decision for the bot player."""
        try:
            # Analyze current situation
            hand_info = self._analyze_hand_strength(player, game_state)
            pot_odds = self._calculate_pot_odds(player, game_state)
            position_strength = self._get_position_strength(player, game_state)
            opponent_analysis = self._analyze_opponents(game_state)
            
            # Get base decision based on playing style
            if self.play_style == PlayStyle.GTO_PRO:
                decision = self._make_gto_decision(
                    player, game_state, hand_info, pot_odds, position_strength
                )
            else:
                decision = self._make_style_based_decision(
                    player, game_state, hand_info, pot_odds, position_strength, opponent_analysis
                )

            return decision

        except Exception as e:
            # Fallback to conservative play
            return BotDecision(
                action=PlayerAction.FOLD,
                reasoning=f"Error in decision making: {e}",
                confidence=0.1
            )

    def _analyze_hand_strength(self, player: Player, game_state: GameState) -> HandStrengthInfo:
        """Analyze the strength of the player's hand."""
        try:
            if not player.cards or len(player.cards) < 2:
                return HandStrengthInfo(0.1, "weak", "No cards")

            # Basic hand strength based on hole cards
            card1, card2 = player.cards[0], player.cards[1]
            
            # High card strength
            high_card = max(card1.rank.value, card2.rank.value)
            
            # Pair bonus
            is_pair = card1.rank == card2.rank
            is_suited = card1.suit == card2.suit
            
            # Base strength calculation
            strength = high_card / 14.0  # Normalize to 0-1
            
            if is_pair:
                strength += 0.3
                if high_card >= 10:  # High pairs
                    strength += 0.2
            
            if is_suited:
                strength += 0.1
                
            # Adjust based on community cards if available
            if game_state.community_cards:
                try:
                    hand_evaluator = HandEvaluator()
                    all_cards = player.cards + game_state.community_cards
                    ranking = hand_evaluator.evaluate_hand(all_cards)
                    strength = ranking.value / 10.0  # Normalize hand ranking
                except:
                    pass  # Keep original strength if evaluation fails
            
            # Categorize strength
            if strength >= 0.8:
                category = "premium"
            elif strength >= 0.6:
                category = "strong"
            elif strength >= 0.4:
                category = "medium"
            else:
                category = "weak"
                
            description = f"{category} hand (strength: {strength:.2f})"
            
            return HandStrengthInfo(
                strength=min(strength, 1.0),
                category=category,
                description=description
            )
            
        except Exception as e:
            return HandStrengthInfo(0.3, "medium", f"Error analyzing hand: {e}")

    def _calculate_pot_odds(self, player: Player, game_state: GameState) -> float:
        """Calculate pot odds for the current situation."""
        try:
            call_amount = game_state.current_bet - player.current_bet
            if call_amount <= 0:
                return 1.0  # No cost to call
                
            pot_size = game_state.pot + call_amount
            if pot_size <= 0:
                return 0.0
                
            return call_amount / pot_size
            
        except Exception:
            return 0.5  # Default odds

    def _get_position_strength(self, player: Player, game_state: GameState) -> float:
        """Get position strength (later position is better)."""
        try:
            if not game_state.players:
                return 0.5
                
            player_index = next((i for i, p in enumerate(game_state.players) if p.id == player.id), 0)
            total_players = len(game_state.players)
            
            # Normalize position (0 = early, 1 = late)
            return player_index / max(total_players - 1, 1)
            
        except Exception:
            return 0.5

    def _analyze_opponents(self, game_state: GameState) -> Dict:
        """Analyze opponent behavior (simplified)."""
        return {
            "aggression_level": 0.5,
            "tightness": 0.5,
            "bluff_frequency": 0.1
        }

    def _make_gto_decision(self, player: Player, game_state: GameState, 
                          hand_info: HandStrengthInfo, pot_odds: float, 
                          position_strength: float) -> BotDecision:
        """Make GTO (Game Theory Optimal) decision."""
        
        # GTO strategy based on hand strength and position
        if hand_info.strength >= 0.8:
            # Premium hands - bet/raise aggressively
            if game_state.current_bet > player.current_bet:
                if random.random() < 0.9:  # 90% call/raise with premium
                    amount = min(game_state.current_bet - player.current_bet + 50, player.chips)
                    return BotDecision(
                        action=PlayerAction.RAISE if amount > game_state.current_bet - player.current_bet else PlayerAction.CALL,
                        amount=amount,
                        reasoning="GTO: Premium hand value bet",
                        confidence=0.9
                    )
            else:
                # Bet for value
                bet_size = int(game_state.pot * 0.7)
                return BotDecision(
                    action=PlayerAction.BET,
                    amount=min(bet_size, player.chips),
                    reasoning="GTO: Premium hand value bet",
                    confidence=0.9
                )
        
        elif hand_info.strength >= 0.6:
            # Strong hands - mixed strategy
            if pot_odds < 0.3:  # Good pot odds
                return BotDecision(
                    action=PlayerAction.CALL,
                    amount=game_state.current_bet - player.current_bet,
                    reasoning="GTO: Good pot odds with strong hand",
                    confidence=0.7
                )
            elif random.random() < 0.6:
                return BotDecision(
                    action=PlayerAction.CALL,
                    amount=game_state.current_bet - player.current_bet,
                    reasoning="GTO: Strong hand call",
                    confidence=0.7
                )
        
        elif hand_info.strength >= 0.4:
            # Medium hands - position dependent
            if position_strength > 0.6 and pot_odds < 0.4:
                return BotDecision(
                    action=PlayerAction.CALL,
                    amount=game_state.current_bet - player.current_bet,
                    reasoning="GTO: Position play with medium hand",
                    confidence=0.5
                )
        
        # Default to fold with weak hands or bad odds
        return BotDecision(
            action=PlayerAction.FOLD,
            reasoning="GTO: Weak hand or bad odds",
            confidence=0.6
        )

    def _make_style_based_decision(self, player: Player, game_state: GameState,
                                 hand_info: HandStrengthInfo, pot_odds: float,
                                 position_strength: float, opponent_analysis: Dict) -> BotDecision:
        """Make decision based on specific playing style."""
        
        call_amount = max(0, game_state.current_bet - player.current_bet)
        
        if self.play_style == PlayStyle.TIGHT_PASSIVE:
            # Very conservative, only plays strong hands
            if hand_info.strength >= 0.7:
                return BotDecision(
                    action=PlayerAction.CALL,
                    amount=call_amount,
                    reasoning="Tight-Passive: Strong hand call",
                    confidence=0.8
                )
            else:
                return BotDecision(
                    action=PlayerAction.FOLD,
                    reasoning="Tight-Passive: Weak hand fold",
                    confidence=0.9
                )
        
        elif self.play_style == PlayStyle.LOOSE_PASSIVE:
            # Calls with many hands, rarely raises
            if hand_info.strength >= 0.3 and pot_odds < 0.5:
                return BotDecision(
                    action=PlayerAction.CALL,
                    amount=call_amount,
                    reasoning="Loose-Passive: Calling station",
                    confidence=0.6
                )
            elif hand_info.strength >= 0.5:
                return BotDecision(
                    action=PlayerAction.CALL,
                    amount=call_amount,
                    reasoning="Loose-Passive: Decent hand call",
                    confidence=0.7
                )
            else:
                return BotDecision(
                    action=PlayerAction.FOLD,
                    reasoning="Loose-Passive: Too weak to call",
                    confidence=0.6
                )
        
        elif self.play_style == PlayStyle.TIGHT_AGGRESSIVE:
            # Selective but aggressive with strong hands
            if hand_info.strength >= 0.8:
                # Strong hands - raise for value
                raise_amount = min(int(game_state.pot * 0.8), player.chips)
                return BotDecision(
                    action=PlayerAction.RAISE,
                    amount=call_amount + raise_amount,
                    reasoning="TAG: Value raise with strong hand",
                    confidence=0.9
                )
            elif hand_info.strength >= 0.6:
                return BotDecision(
                    action=PlayerAction.CALL,
                    amount=call_amount,
                    reasoning="TAG: Call with good hand",
                    confidence=0.7
                )
            else:
                return BotDecision(
                    action=PlayerAction.FOLD,
                    reasoning="TAG: Fold weak hand",
                    confidence=0.8
                )
        
        elif self.play_style == PlayStyle.LOOSE_AGGRESSIVE:
            # Aggressive with many hands, lots of bluffs
            if hand_info.strength >= 0.7:
                # Strong hands - bet big
                raise_amount = min(int(game_state.pot * 1.2), player.chips)
                return BotDecision(
                    action=PlayerAction.RAISE,
                    amount=call_amount + raise_amount,
                    reasoning="LAG: Aggressive value bet",
                    confidence=0.8
                )
            elif hand_info.strength >= 0.4 or random.random() < self.bluff_frequency:
                # Medium hands or bluffs
                if random.random() < 0.6:  # Sometimes raise, sometimes call
                    raise_amount = min(int(game_state.pot * 0.6), player.chips)
                    return BotDecision(
                        action=PlayerAction.RAISE,
                        amount=call_amount + raise_amount,
                        reasoning="LAG: Aggressive bluff/semi-bluff",
                        confidence=0.5
                    )
                else:
                    return BotDecision(
                        action=PlayerAction.CALL,
                        amount=call_amount,
                        reasoning="LAG: Call with speculative hand",
                        confidence=0.6
                    )
            else:
                return BotDecision(
                    action=PlayerAction.FOLD,
                    reasoning="LAG: Even maniacs fold sometimes",
                    confidence=0.7
                )
        
        # Default fallback
        return BotDecision(
            action=PlayerAction.FOLD,
            reasoning="Default: Conservative fold",
            confidence=0.5
        )
