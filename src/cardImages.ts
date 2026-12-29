import cardBack from './assets/images/back.png?format=webp&quality=90';

/** The address of the image for the back of every card. */
export const cardBackImage: string = cardBack;

/** Returns the address of a card's image. */
export function getCardImage(artworkKey: string, cardKey: string): string {
    const image = images[`./assets/cards/${artworkKey}/${cardKey}.png`];
    if (!image) {
        throw new Error(`The ${artworkKey} artwork has no image for the card "${cardKey}".`);
    }
    return image;
}

/**
 * Every card in every deck. The build converts them to WebP, which is about a sixth of the size, and
 * puts a hash of the content in each name so that browsers can keep them forever.
 */
const images = import.meta.glob<string>('./assets/cards/*/*.png', {
    eager: true,
    import: 'default',
    query: {format: 'webp', quality: '90'},
});
