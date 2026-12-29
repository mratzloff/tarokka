import {describe, expect, it} from 'vitest';

import {data} from './data';
import {drawReading, removeCards} from './reading';

const {deck, spread} = data;
const nothingLocked = spread.map(() => null);

/** Returns numbers that look random but are the same in each run. */
function createRandom(seed: number): () => number {
    let state = seed;
    return () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
    };
}

function keysOf(cards: readonly {key: string}[] | null): string[] {
    return (cards ?? []).map(card => card.key);
}

describe('drawReading', () => {
    it('draws one card for each place, from the right deck', () => {
        const reading = drawReading(deck, spread, nothingLocked);
        expect(reading).toHaveLength(5);
        expect(reading?.map(card => ('suit' in card ? 'low' : 'high'))).toEqual(
            spread.map(place => place.deck),
        );
    });

    it('never draws the same card twice', () => {
        for (let seed = 1; seed <= 2000; ++seed) {
            const keys = keysOf(drawReading(deck, spread, nothingLocked, createRandom(seed)));
            expect(new Set(keys).size).toBe(5);
        }
    });

    it('draws every card about as often as the others', () => {
        const counts = new Map<string, number>();
        const random = createRandom(7);
        for (let index = 0; index < 8000; ++index) {
            for (const key of keysOf(drawReading(deck, spread, nothingLocked, random))) {
                counts.set(key, (counts.get(key) ?? 0) + 1);
            }
        }
        // Each reading has 3 of 40 low cards, and 2 of 14 high cards.
        for (const card of deck.low) {
            expect(counts.get(card.key), card.key).toBeGreaterThan(600 * 0.8);
            expect(counts.get(card.key), card.key).toBeLessThan(600 * 1.2);
        }
        for (const card of deck.high) {
            expect(counts.get(card.key), card.key).toBeGreaterThan(1143 * 0.8);
            expect(counts.get(card.key), card.key).toBeLessThan(1143 * 1.2);
        }
    });

    it('always puts a locked card in its place, and nowhere else', () => {
        // The third place is locked, so the first two must not draw its card.
        const lockedKeys = [null, null, 'mercenary', null, 'ghost'];
        for (let seed = 1; seed <= 2000; ++seed) {
            const keys = keysOf(drawReading(deck, spread, lockedKeys, createRandom(seed)));
            expect(keys[2]).toBe('mercenary');
            expect(keys[4]).toBe('ghost');
            expect(new Set(keys).size).toBe(5);
        }
    });

    it('gives a card that is locked in two places only to the first one', () => {
        const keys = keysOf(drawReading(deck, spread, ['monk', 'monk', null, null, null]));
        expect(keys[0]).toBe('monk');
        expect(keys[1]).not.toBe('monk');
    });

    it('ignores a locked card that is not in the deck', () => {
        const small = removeCards(deck, ['monk']);
        const reading = drawReading(small, spread, ['monk', 'joker', 'ghost', 'priest', null]);
        expect(reading).toHaveLength(5);
        expect(keysOf(reading)).not.toContain('monk');
        // "ghost" is a high card and "priest" is a low one, so they cannot be in those places.
        expect(reading?.[2]?.key).not.toBe('ghost');
        expect(reading?.[3]?.key).not.toBe('priest');
    });

    it('can use the last cards of a deck', () => {
        const small = {high: deck.high.slice(0, 2), low: deck.low.slice(0, 3)};
        const keys = keysOf(drawReading(small, spread, nothingLocked));
        expect(keys.sort()).toEqual(keysOf([...small.high, ...small.low]).sort());
    });

    it.each([
        ['high', {high: deck.high.slice(0, 1), low: deck.low}],
        ['low', {high: deck.high, low: deck.low.slice(0, 2)}],
    ])('returns null when there are not enough %s cards', (_name, small) => {
        expect(drawReading(small, spread, nothingLocked)).toBeNull();
    });

    it('does not change the deck', () => {
        const copy = structuredClone(deck);
        drawReading(deck, spread, nothingLocked);
        expect(deck).toEqual(copy);
    });
});

describe('removeCards', () => {
    it('takes cards out of both halves of the deck', () => {
        const small = removeCards(deck, ['ghost', 'monk', 'joker']);
        expect(small.high).toHaveLength(13);
        expect(small.low).toHaveLength(39);
        expect(keysOf([...small.high, ...small.low])).not.toContain('ghost');
        expect(keysOf([...small.high, ...small.low])).not.toContain('monk');
    });
});
