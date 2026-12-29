import type {Artwork, SpreadCard} from './types';

/** Returns the key of the saved artwork, or of the default if that artwork does not exist. */
export function getArtworkKey(artwork: readonly Artwork[]): string {
    const savedKey = read(ARTWORK_KEY);
    return artwork.find(each => each.key === savedKey)?.key ?? DEFAULT_ARTWORK_KEY;
}

/** Returns the key of the card that is locked in each place of the spread, or null. */
export function getLockedKeys(spread: readonly SpreadCard[]): (string | null)[] {
    return spread.map(place => read(place.key));
}

/** Returns the keys of the cards that the Dungeon Master took out of the deck. */
export function getRemovedKeys(): string[] {
    const keys = read(REMOVED_CARDS_KEY);
    if (!keys) {
        return [];
    }
    return keys.split(',');
}

export function lockCard(place: SpreadCard, cardKey: string): void {
    write(place.key, cardKey);
}

export function saveArtworkKey(key: string): void {
    write(ARTWORK_KEY, key);
}

export function saveRemovedKeys(keys: readonly string[]): void {
    write(REMOVED_CARDS_KEY, keys.join(',') || null);
}

export function unlockCard(place: SpreadCard): void {
    write(place.key, null);
}

/*
 * What the browser remembers between visits. Do not rename these keys, or people lose their settings.
 * Each locked card is saved under the key of its place in the spread.
 */
const ARTWORK_KEY = 'artwork';
const DEFAULT_ARTWORK_KEY = 'forbidden-lore';
const REMOVED_CARDS_KEY = 'removed-cards';

function read(key: string): string | null {
    return getStorage()?.getItem(key) ?? null;
}

/** Saves a value, or deletes it if it is null. */
function write(key: string, value: string | null): void {
    if (value === null) {
        getStorage()?.removeItem(key);
    } else {
        getStorage()?.setItem(key, value);
    }
}

/** Returns null if the person blocks all cookies, because then even reading the property fails. */
function getStorage(): Storage | null {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}
