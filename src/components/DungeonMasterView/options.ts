import type {GroupBase} from 'react-select';

import type {Deck, DeckCard} from '../../types';

/** A choice in a list. */
export interface Option {
    readonly label: string;
    readonly value: string;
}

/** Returns every card, in groups: the high cards first, and then the low ones by location. */
export function getCardOptionGroups(deck: Deck): GroupBase<Option>[] {
    const locations = Map.groupBy(deck.low, card => card.location);
    const lowGroups = [...locations].map(([location, cards]) =>
        getGroup(`Low: ${location}`, cards),
    );
    return [
        getGroup('High', deck.high),
        ...lowGroups.sort((a, b) => a.label.localeCompare(b.label)),
    ];
}

/** Returns the options for some cards, in the same order. It leaves out keys that do not exist. */
export function getCardOptions(deck: Deck, keys: readonly string[]): Option[] {
    const cards: DeckCard[] = [...deck.high, ...deck.low];
    return keys.flatMap(key => cards.filter(card => card.key === key).map(getOption));
}

function getGroup(label: string, cards: readonly DeckCard[]): {label: string; options: Option[]} {
    const options = cards.map(getOption);
    return {label, options: options.sort((a, b) => a.label.localeCompare(b.label))};
}

function getOption(card: DeckCard): Option {
    return {label: `The ${card.name}`, value: card.key};
}
