import {afterEach, describe, expect, it, vi} from 'vitest';

import {data} from './data';
import {
    getArtworkKey,
    getLockedKeys,
    getRemovedKeys,
    lockCard,
    saveArtworkKey,
    saveRemovedKeys,
    unlockCard,
} from './settings';

const {artwork, spread} = data;
const [tome] = spread as [(typeof spread)[number]];

describe('settings', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('starts with the default artwork and nothing locked or removed', () => {
        expect(getArtworkKey(artwork)).toBe('forbidden-lore');
        expect(getLockedKeys(spread)).toEqual([null, null, null, null, null]);
        expect(getRemovedKeys()).toEqual([]);
    });

    it('remembers the artwork', () => {
        saveArtworkKey('gale-force-nine');
        expect(getArtworkKey(artwork)).toBe('gale-force-nine');
    });

    it('goes back to the default when the saved artwork does not exist', () => {
        saveArtworkKey('sword-and-sorcery');
        expect(getArtworkKey(artwork)).toBe('forbidden-lore');
    });

    it('remembers locked cards until they are unlocked', () => {
        lockCard(tome, 'monk');
        expect(getLockedKeys(spread)).toEqual(['monk', null, null, null, null]);
        unlockCard(tome);
        expect(getLockedKeys(spread)).toEqual([null, null, null, null, null]);
    });

    it('remembers removed cards, and forgets them when the list is empty', () => {
        saveRemovedKeys(['ghost', 'monk']);
        expect(getRemovedKeys()).toEqual(['ghost', 'monk']);
        saveRemovedKeys([]);
        expect(getRemovedKeys()).toEqual([]);
        expect(localStorage).toHaveLength(0);
    });

    it('still reads what the version of the site from 2020 saved', () => {
        localStorage.setItem('artwork', 'gale-force-nine-colorized');
        localStorage.setItem('removed-cards', 'ghost,monk');
        localStorage.setItem('tome', 'thief');
        expect(getArtworkKey(artwork)).toBe('gale-force-nine-colorized');
        expect(getRemovedKeys()).toEqual(['ghost', 'monk']);
        expect(getLockedKeys(spread)[0]).toBe('thief');
    });

    it('works without saving anything when the browser blocks storage', () => {
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
            throw new DOMException('Access is denied.', 'SecurityError');
        });
        saveArtworkKey('gale-force-nine');
        lockCard(tome, 'monk');
        unlockCard(tome);
        expect(getArtworkKey(artwork)).toBe('forbidden-lore');
        expect(getLockedKeys(spread)[0]).toBeNull();
    });
});
