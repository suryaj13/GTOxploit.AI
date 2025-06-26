"""Deck management for poker games."""

import random
from typing import List, Optional

from ..models.game import Card, Suit


class DeckManager:
    """Manages a deck of playing cards."""

    def __init__(self) -> None:
        """Initialize a new deck."""
        self.deck: List[Card] = []
        self.used_cards: List[Card] = []
        self._create_deck()
        self.shuffle()

    def _create_deck(self) -> None:
        """Create a standard 52-card deck."""
        ranks = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]
        
        self.deck = []
        for suit in Suit:
            for i, rank in enumerate(ranks):
                card = Card(
                    suit=suit,
                    rank=rank,
                    value=i + 2  # 2=2, 3=3, ..., K=13, A=14
                )
                self.deck.append(card)

    def shuffle(self) -> None:
        """Shuffle the deck using Fisher-Yates algorithm."""
        random.shuffle(self.deck)

    def deal_card(self) -> Optional[Card]:
        """Deal one card from the top of the deck."""
        if not self.deck:
            return None
        
        card = self.deck.pop()
        self.used_cards.append(card)
        return card

    def deal_cards(self, count: int) -> List[Card]:
        """Deal multiple cards from the deck."""
        cards = []
        for _ in range(count):
            card = self.deal_card()
            if card:
                cards.append(card)
            else:
                break
        return cards

    def reset(self) -> None:
        """Reset deck with all cards and shuffle."""
        self.deck.extend(self.used_cards)
        self.used_cards = []
        self.shuffle()

    def remaining_cards(self) -> int:
        """Get number of cards remaining in deck."""
        return len(self.deck)

    def get_used_cards(self) -> List[Card]:
        """Get list of used cards."""
        return self.used_cards.copy()

    def peek(self, count: int = 1) -> List[Card]:
        """Peek at top cards without dealing them."""
        return self.deck[-count:] if count <= len(self.deck) else self.deck.copy()

    def has_card(self, card: Card) -> bool:
        """Check if a specific card is still in the deck."""
        return any(
            c.suit == card.suit and c.rank == card.rank 
            for c in self.deck
        )

    def remove_cards(self, cards: List[Card]) -> None:
        """Remove specific cards from deck (for testing scenarios)."""
        for card_to_remove in cards:
            for i, deck_card in enumerate(self.deck):
                if (deck_card.suit == card_to_remove.suit and 
                    deck_card.rank == card_to_remove.rank):
                    removed_card = self.deck.pop(i)
                    self.used_cards.append(removed_card)
                    break

    def __len__(self) -> int:
        """Return number of cards in deck."""
        return len(self.deck)

    def __str__(self) -> str:
        """String representation of deck."""
        return f"Deck({len(self.deck)} cards remaining)" 