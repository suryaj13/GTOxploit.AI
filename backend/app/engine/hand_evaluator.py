"""Poker hand evaluation engine."""

from itertools import combinations
from typing import List, Optional, Dict, Tuple
from collections import Counter

from ..models.game import Card, HandRanking, Suit


class HandEvaluator:
    """Evaluates poker hands and determines rankings."""

    @staticmethod
    def evaluate_hand(player_cards: List[Card], community_cards: List[Card]) -> HandRanking:
        """Evaluate the best possible hand from available cards."""
        all_cards = player_cards + community_cards
        
        if len(all_cards) < 5:
            return HandRanking(
                rank=0,
                name="Incomplete Hand",
                cards=player_cards,
                score=0
            )

        # Get best 5-card hand from all available cards
        return HandEvaluator.get_best_hand(all_cards)

    @staticmethod
    def get_best_hand(cards: List[Card]) -> HandRanking:
        """Get the best 5-card hand from a list of cards."""
        if len(cards) < 5:
            raise ValueError("Need at least 5 cards to evaluate a hand")
        
        if len(cards) == 5:
            return HandEvaluator._evaluate_five_cards(cards)
        
        # Try all possible 5-card combinations
        best_hand = None
        best_score = -1
        
        for card_combo in combinations(cards, 5):
            hand = HandEvaluator._evaluate_five_cards(list(card_combo))
            if hand.score > best_score:
                best_hand = hand
                best_score = hand.score
        
        return best_hand or HandRanking(rank=0, name="Error", cards=[], score=0)

    @staticmethod
    def _evaluate_five_cards(cards: List[Card]) -> HandRanking:
        """Evaluate exactly 5 cards for hand ranking."""
        # Sort cards by value (highest first)
        sorted_cards = sorted(cards, key=lambda c: c.value, reverse=True)
        
        # Check for each hand type (highest to lowest)
        for check_func in [
            HandEvaluator._check_royal_flush,
            HandEvaluator._check_straight_flush,
            HandEvaluator._check_four_of_a_kind,
            HandEvaluator._check_full_house,
            HandEvaluator._check_flush,
            HandEvaluator._check_straight,
            HandEvaluator._check_three_of_a_kind,
            HandEvaluator._check_two_pair,
            HandEvaluator._check_pair,
        ]:
            result = check_func(sorted_cards)
            if result:
                return result
        
        return HandEvaluator._get_high_card(sorted_cards)

    @staticmethod
    def _check_royal_flush(cards: List[Card]) -> Optional[HandRanking]:
        """Check for royal flush (A-K-Q-J-10 suited)."""
        suits = HandEvaluator._group_by_suit(cards)
        
        for suit, suit_cards in suits.items():
            if len(suit_cards) >= 5:
                suit_cards_sorted = sorted(suit_cards, key=lambda c: c.value, reverse=True)
                if (suit_cards_sorted[0].value == 14 and  # Ace
                    suit_cards_sorted[1].value == 13 and  # King
                    suit_cards_sorted[2].value == 12 and  # Queen
                    suit_cards_sorted[3].value == 11 and  # Jack
                    suit_cards_sorted[4].value == 10):    # Ten
                    hand_cards = suit_cards_sorted[:5]
                    return HandRanking(
                        rank=10,
                        name="Royal Flush",
                        cards=hand_cards,
                        score=HandEvaluator._calculate_score(10, hand_cards)
                    )
        return None

    @staticmethod
    def _check_straight_flush(cards: List[Card]) -> Optional[HandRanking]:
        """Check for straight flush."""
        suits = HandEvaluator._group_by_suit(cards)
        
        for suit, suit_cards in suits.items():
            if len(suit_cards) >= 5:
                straight = HandEvaluator._check_straight(suit_cards)
                if straight:
                    return HandRanking(
                        rank=9,
                        name="Straight Flush",
                        cards=straight.cards,
                        score=HandEvaluator._calculate_score(9, straight.cards)
                    )
        return None

    @staticmethod
    def _check_four_of_a_kind(cards: List[Card]) -> Optional[HandRanking]:
        """Check for four of a kind."""
        ranks = HandEvaluator._group_by_rank(cards)
        
        for rank, rank_cards in ranks.items():
            if len(rank_cards) == 4:
                remaining = [c for c in cards if c.rank != rank][:1]
                hand_cards = rank_cards + remaining
                return HandRanking(
                    rank=8,
                    name="Four of a Kind",
                    cards=hand_cards,
                    score=HandEvaluator._calculate_score(8, hand_cards)
                )
        return None

    @staticmethod
    def _check_full_house(cards: List[Card]) -> Optional[HandRanking]:
        """Check for full house (three of a kind + pair)."""
        ranks = HandEvaluator._group_by_rank(cards)
        three_of_kind = None
        pair = None
        
        # Find three of a kind first
        for rank, rank_cards in ranks.items():
            if len(rank_cards) == 3 and three_of_kind is None:
                three_of_kind = rank_cards
                break
        
        # Find pair (different from three of a kind)
        for rank, rank_cards in ranks.items():
            if len(rank_cards) >= 2 and rank_cards != three_of_kind and pair is None:
                pair = rank_cards[:2]
                break
        
        if three_of_kind and pair:
            hand_cards = three_of_kind + pair
            return HandRanking(
                rank=7,
                name="Full House",
                cards=hand_cards,
                score=HandEvaluator._calculate_score(7, hand_cards)
            )
        return None

    @staticmethod
    def _check_flush(cards: List[Card]) -> Optional[HandRanking]:
        """Check for flush (5 cards of same suit)."""
        suits = HandEvaluator._group_by_suit(cards)
        
        for suit, suit_cards in suits.items():
            if len(suit_cards) >= 5:
                flush_cards = sorted(suit_cards, key=lambda c: c.value, reverse=True)[:5]
                return HandRanking(
                    rank=6,
                    name="Flush",
                    cards=flush_cards,
                    score=HandEvaluator._calculate_score(6, flush_cards)
                )
        return None

    @staticmethod
    def _check_straight(cards: List[Card]) -> Optional[HandRanking]:
        """Check for straight (5 consecutive cards)."""
        unique_values = sorted(list(set(c.value for c in cards)), reverse=True)
        
        # Check for regular straight
        for i in range(len(unique_values) - 4):
            if unique_values[i] - unique_values[i + 4] == 4:
                straight_cards = []
                for j in range(5):
                    card = next(c for c in cards if c.value == unique_values[i + j])
                    straight_cards.append(card)
                return HandRanking(
                    rank=5,
                    name="Straight",
                    cards=straight_cards,
                    score=HandEvaluator._calculate_score(5, straight_cards)
                )
        
        # Check for A-2-3-4-5 straight (wheel)
        wheel_values = {14, 5, 4, 3, 2}  # A, 5, 4, 3, 2
        if wheel_values.issubset(set(unique_values)):
            wheel_cards = []
            for value in [14, 5, 4, 3, 2]:
                card = next(c for c in cards if c.value == value)
                wheel_cards.append(card)
            return HandRanking(
                rank=5,
                name="Straight",
                cards=wheel_cards,
                score=HandEvaluator._calculate_score(5, wheel_cards, override_high=5)
            )
        
        return None

    @staticmethod
    def _check_three_of_a_kind(cards: List[Card]) -> Optional[HandRanking]:
        """Check for three of a kind."""
        ranks = HandEvaluator._group_by_rank(cards)
        
        for rank, rank_cards in ranks.items():
            if len(rank_cards) == 3:
                remaining = sorted(
                    [c for c in cards if c.rank != rank],
                    key=lambda c: c.value,
                    reverse=True
                )[:2]
                hand_cards = rank_cards + remaining
                return HandRanking(
                    rank=4,
                    name="Three of a Kind",
                    cards=hand_cards,
                    score=HandEvaluator._calculate_score(4, hand_cards)
                )
        return None

    @staticmethod
    def _check_two_pair(cards: List[Card]) -> Optional[HandRanking]:
        """Check for two pair."""
        ranks = HandEvaluator._group_by_rank(cards)
        pairs = []
        
        # Find all pairs, sorted by rank
        for rank, rank_cards in ranks.items():
            if len(rank_cards) >= 2:
                pairs.extend(rank_cards[:2])
        
        if len(pairs) >= 4:
            # Sort pairs by value and take top 2 pairs
            pairs_sorted = sorted(pairs, key=lambda c: c.value, reverse=True)
            two_pairs = pairs_sorted[:4]
            
            # Get highest remaining card
            remaining = sorted(
                [c for c in cards if c not in two_pairs],
                key=lambda c: c.value,
                reverse=True
            )[:1]
            
            hand_cards = two_pairs + remaining
            return HandRanking(
                rank=3,
                name="Two Pair",
                cards=hand_cards,
                score=HandEvaluator._calculate_score(3, hand_cards)
            )
        return None

    @staticmethod
    def _check_pair(cards: List[Card]) -> Optional[HandRanking]:
        """Check for pair."""
        ranks = HandEvaluator._group_by_rank(cards)
        
        for rank, rank_cards in ranks.items():
            if len(rank_cards) >= 2:
                pair_cards = rank_cards[:2]
                remaining = sorted(
                    [c for c in cards if c.rank != rank],
                    key=lambda c: c.value,
                    reverse=True
                )[:3]
                hand_cards = pair_cards + remaining
                return HandRanking(
                    rank=2,
                    name="Pair",
                    cards=hand_cards,
                    score=HandEvaluator._calculate_score(2, hand_cards)
                )
        return None

    @staticmethod
    def _get_high_card(cards: List[Card]) -> HandRanking:
        """Get high card hand."""
        high_cards = sorted(cards, key=lambda c: c.value, reverse=True)[:5]
        return HandRanking(
            rank=1,
            name="High Card",
            cards=high_cards,
            score=HandEvaluator._calculate_score(1, high_cards)
        )

    @staticmethod
    def _group_by_suit(cards: List[Card]) -> Dict[Suit, List[Card]]:
        """Group cards by suit."""
        suits: Dict[Suit, List[Card]] = {}
        for card in cards:
            if card.suit not in suits:
                suits[card.suit] = []
            suits[card.suit].append(card)
        return suits

    @staticmethod
    def _group_by_rank(cards: List[Card]) -> Dict[str, List[Card]]:
        """Group cards by rank."""
        ranks: Dict[str, List[Card]] = {}
        for card in cards:
            if card.rank not in ranks:
                ranks[card.rank] = []
            ranks[card.rank].append(card)
        return ranks

    @staticmethod
    def _calculate_score(hand_rank: int, cards: List[Card], override_high: Optional[int] = None) -> int:
        """Calculate numeric score for hand comparison."""
        # Format: RRKKKKK where RR is hand rank, KKKKK are kicker values
        score = hand_rank * 100_000_000  # Hand rank gets highest weight
        
        # Add kicker values (up to 5 cards)
        sorted_cards = sorted(cards, key=lambda c: c.value, reverse=True)
        for i, card in enumerate(sorted_cards[:5]):
            card_value = override_high if i == 0 and override_high else card.value
            score += card_value * (100 ** (4 - i))
        
        return score

    @staticmethod
    def compare_hands(hand1: HandRanking, hand2: HandRanking) -> int:
        """Compare two hands. Returns 1 if hand1 wins, -1 if hand2 wins, 0 for tie."""
        if hand1.score > hand2.score:
            return 1
        elif hand1.score < hand2.score:
            return -1
        else:
            return 0

    @staticmethod
    def get_hand_strength(hand: HandRanking) -> float:
        """Get normalized hand strength (0-1)."""
        rank_strengths = {
            10: 1.0,    # Royal Flush
            9: 0.95,    # Straight Flush
            8: 0.9,     # Four of a Kind
            7: 0.85,    # Full House
            6: 0.8,     # Flush
            5: 0.7,     # Straight
            4: 0.6,     # Three of a Kind
            3: 0.45,    # Two Pair
            2: 0.3,     # Pair
            1: 0.15,    # High Card
            0: 0.1      # Incomplete
        }
        return rank_strengths.get(hand.rank, 0.1) 