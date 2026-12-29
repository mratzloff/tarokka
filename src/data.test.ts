import {describe, expect, it} from 'vitest';

import {getCardImage} from './cardImages';
import {data} from './data';
import type {DeckCard} from './types';

const {artwork, deck, spread} = data;
const cards: DeckCard[] = [...deck.high, ...deck.low];

/** Everything in the data that a person reads or hears, with the key of its card. */
const texts = [
    ...deck.high.flatMap(card => [
        [card.key, card.strahdText],
        [card.key, card.strahdSecretText],
        ...card.alliesText.map(text => [card.key, text]),
        ...card.alliesSecretText.map(text => [card.key, text]),
    ]),
    ...deck.low.flatMap(card => [
        [card.key, card.text],
        [card.key, card.secretText],
    ]),
    ...spread.map(place => [place.key, place.secretText]),
] as [string, string][];

describe('the deck', () => {
    it('has 14 high cards and 40 low cards', () => {
        expect(deck.high).toHaveLength(14);
        expect(deck.low).toHaveLength(40);
    });

    it('gives every card its own key', () => {
        expect(new Set(cards.map(card => card.key)).size).toBe(54);
    });

    it('has the values 1 to 10 once in each suit', () => {
        const suits = Map.groupBy(deck.low, card => card.suit);
        expect([...suits.keys()].sort()).toEqual(['Coins', 'Glyphs', 'Stars', 'Swords']);
        for (const suitCards of suits.values()) {
            const values = suitCards.map(card => card.value).sort((a, b) => a - b);
            expect(values).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        }
    });

    it('has a text and a secret text for each ally', () => {
        for (const card of deck.high) {
            expect(card.allies.length, card.key).toBeGreaterThan(0);
            expect(card.alliesText, card.key).toHaveLength(card.allies.length);
            expect(card.alliesSecretText, card.key).toHaveLength(card.allies.length);
        }
    });

    it('names the treasure in each secret text, so that the script can replace it', () => {
        for (const card of deck.low) {
            expect(card.secretText, card.key).toMatch(/^The treasure\b/);
        }
    });
});

describe('the spread', () => {
    it('has five places with different keys and positions', () => {
        expect(spread.map(place => place.key)).toEqual([
            'tome',
            'ravenkind',
            'sunsword',
            'ally',
            'strahd',
        ]);
        expect(new Set(spread.map(place => place.position)).size).toBe(5);
    });

    it('draws the treasures from the low deck and the people from the high deck', () => {
        expect(spread.map(place => place.deck)).toEqual(['low', 'low', 'low', 'high', 'high']);
    });
});

describe('the artwork', () => {
    it.each(artwork.map(each => each.key))('has an image of every card for %s', artworkKey => {
        const images = cards.map(card => getCardImage(artworkKey, card.key));
        expect(new Set(images).size).toBe(54);
    });

    it('fails with a clear message for a card without an image', () => {
        expect(() => getCardImage('forbidden-lore', 'joker')).toThrow(
            'The forbidden-lore artwork has no image for the card "joker".',
        );
    });
});

describe('the text', () => {
    /** Returns the texts that do not follow a rule. */
    const without = (rule: RegExp): string[] =>
        texts.filter(([, text]) => !rule.test(text)).map(([key, text]) => `${key}: ${text}`);

    it('ends with punctuation everywhere', () => {
        expect(without(/[.!?]["')]*$/)).toEqual([]);
    });

    it('has no numbers stuck to a word and no double spaces', () => {
        expect(without(/^(?!.*(chapter|areas?|crypt)\d)(?!.* {2})/s)).toEqual([]);
    });

    it('uses only straight quotation marks', () => {
        expect(without(/^[^\u2018\u2019\u201c\u201d]*$/)).toEqual([]);
    });

    it("gives Sergei's tomb and Strahd's tomb the same area everywhere", () => {
        const areas = (place: string): Set<string | undefined> =>
            new Set(
                texts.flatMap(([, text]) =>
                    [
                        ...text.matchAll(
                            new RegExp(`${place} \\((?:chapter 4, )?area (K\\d+)`, 'g'),
                        ),
                    ].map(match => match[1]),
                ),
            );
        expect(areas("Sergei's tomb")).toEqual(new Set(['K85']));
        expect(areas("(?:his|Strahd's) tomb")).toEqual(new Set(['K86']));
    });

    it('spells the name of each ally the same way in the secret text', () => {
        for (const card of deck.high.filter(each => each.key !== 'darklord')) {
            for (const [index, name] of card.allies.entries()) {
                expect(card.alliesSecretText[index], card.key).toContain(name);
            }
        }
    });
});
