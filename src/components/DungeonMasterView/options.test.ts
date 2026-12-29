import {describe, expect, it} from 'vitest';

import {data} from '../../data';
import {getCardOptionGroups, getCardOptions} from './options';

describe('the list of cards to remove', () => {
    const groups = getCardOptionGroups(data.deck);

    it('has every card once', () => {
        const values = groups.flatMap(group => group.options.map(option => option.value));
        expect(new Set(values).size).toBe(54);
        expect(values).toHaveLength(54);
    });

    it('starts with the high cards, and then has the low ones by location', () => {
        const [high, ...low] = groups.map(group => group.label ?? '');
        expect(high).toBe('High');
        expect(low).toHaveLength(14);
        expect(low.every(label => label.startsWith('Low: '))).toBe(true);
        expect(low).toEqual(low.toSorted((a, b) => a.localeCompare(b)));
    });

    it('puts the cards in each group in alphabetical order', () => {
        for (const {options} of groups) {
            const labels = options.map(option => option.label);
            expect(labels).toEqual(labels.toSorted((a, b) => a.localeCompare(b)));
        }
    });

    it('finds the options for the saved cards, and leaves out unknown ones', () => {
        expect(getCardOptions(data.deck, ['priest', 'joker', 'ghost'])).toEqual([
            {label: 'The Priest', value: 'priest'},
            {label: 'The Ghost', value: 'ghost'},
        ]);
    });
});
