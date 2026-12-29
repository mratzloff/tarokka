/** Card artwork. */
export interface Artwork {
    readonly key: string;
    readonly name: string;
}

/** Everything in data.json. */
export interface Data {
    readonly artwork: readonly Artwork[];
    readonly deck: Deck;
    readonly spread: readonly SpreadCard[];
}

/** The tarokka deck. */
export interface Deck {
    readonly high: readonly HighCard[];
    readonly low: readonly LowCard[];
}

/** A card from either half of the deck. */
export type DeckCard = HighCard | LowCard;

/** A card in the high deck, meaning the trump cards without a number or suit. */
export interface HighCard {
    readonly allies: readonly string[];
    readonly alliesSecretText: readonly string[];
    readonly alliesText: readonly string[];
    /** Unique in the whole deck. It is also the name of the card's image. */
    readonly key: string;
    readonly name: string;
    readonly strahdSecretText: string;
    readonly strahdText: string;
}

/** A card in the low deck, meaning the cards with a number and suit. */
export interface LowCard {
    /** Unique in the whole deck. It is also the name of the card's image. */
    readonly key: string;
    readonly location: string;
    readonly name: string;
    readonly secretText: string;
    readonly suit: string;
    readonly text: string;
    /** From 1 to 10, where 10 is the master of the suit. */
    readonly value: number;
}

/**
 * A place in the tarokka spread, with the meaning of the place and the deck to draw its card from.
 */
export interface SpreadCard {
    readonly deck: 'high' | 'low';
    readonly key: string;
    readonly name: string;
    /** Where the card lies in the spread, such as "Left". */
    readonly position: string;
    readonly secretText: string;
}
