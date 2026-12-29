import type {DeckCard} from './types';

/** The channel that the player view and the Dungeon Master's view use to talk to each other. */
export const CHANNEL_NAME = 'tarokka';

/** The Dungeon Master's view tells the player view to change the artwork. */
export interface ChangeArtworkMessage {
    readonly key: string;
    readonly type: 'change-artwork';
}

/** The Dungeon Master's view tells the player view which cards to leave out of the deck. */
export interface RemoveCardsMessage {
    readonly keys: readonly string[];
    readonly type: 'remove-cards';
}

/** The Dungeon Master's view asks the player view for the reading. */
export interface SendDataMessage {
    readonly type: 'send-data';
}

/** The player view tells the Dungeon Master's view about the reading. */
export interface UpdateDataMessage {
    /** One card for each place in the spread, or none if there is an error. */
    readonly draws: readonly DeckCard[];
    readonly error: string;
    readonly type: 'update-data';
}

/**
 * Anything on the channel. Every open view receives every message, except its own, so each one has to
 * leave out those that are not for it.
 */
export type Message =
    ChangeArtworkMessage | RemoveCardsMessage | SendDataMessage | UpdateDataMessage;
