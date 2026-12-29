import type {Deck, DeckCard, SpreadCard} from './types';

/**
 * Draws a card for each place in the spread, and never the same card twice. A place with a locked
 * card gets that card, unless the card is no longer in the deck or an earlier place already has it.
 *
 * Returns null if the deck does not have enough cards.
 */
export function drawReading(
    deck: Deck,
    spread: readonly SpreadCard[],
    lockedKeys: readonly (string | null)[],
    random: () => number = Math.random,
): DeckCard[] | null {
    const remaining = {high: [...deck.high], low: [...deck.low]};

    // Take out all the locked cards first, so that no other place can draw one of them.
    const draws = spread.map((place, index): DeckCard | undefined => {
        const cards: DeckCard[] = remaining[place.deck];
        const lockedIndex = cards.findIndex(card => card.key === lockedKeys[index]);
        if (lockedIndex === -1) {
            return undefined;
        }
        return cards.splice(lockedIndex, 1)[0];
    });

    const reading: DeckCard[] = [];
    for (const [index, place] of spread.entries()) {
        const cards: DeckCard[] = remaining[place.deck];
        const card = draws[index] ?? cards.splice(Math.floor(random() * cards.length), 1)[0];
        if (!card) {
            return null;
        }
        reading.push(card);
    }
    return reading;
}

/** Returns a deck without some of its cards. */
export function removeCards(deck: Deck, keys: readonly string[]): Deck {
    return {
        high: deck.high.filter(card => !keys.includes(card.key)),
        low: deck.low.filter(card => !keys.includes(card.key)),
    };
}
