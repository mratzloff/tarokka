import {test as base, type Page} from '@playwright/test';

export {expect} from '@playwright/test';

/**
 * Fails a test when a page logs an error. That includes anything that the security headers block, and
 * files that do not load.
 */
export const test = base.extend<{errors: string[]}>({
    errors: [
        async ({context}, use) => {
            const errors: string[] = [];
            context.on('weberror', error => errors.push(error.error().message));
            context.on('console', message => {
                if (message.type() === 'error') {
                    errors.push(message.text());
                }
            });
            await use(errors);
            base.expect(errors).toEqual([]);
        },
        {auto: true},
    ],
});

/** Opens the player view and the Dungeon Master's view in two tabs of one browser. */
export async function openBothViews(page: Page): Promise<{dm: Page; player: Page}> {
    await page.goto('/');
    const dm = await page.context().newPage();
    await dm.goto('/dm');
    await base.expect(dm.getByRole('heading', {level: 2})).toHaveCount(5);
    return {dm, player: page};
}

/** Returns the names of the cards in the Dungeon Master's view, such as "The Monk". */
export async function readCardNames(dm: Page): Promise<string[]> {
    const names = await dm
        .locator('section img')
        .evaluateAll(images => images.map(image => image.getAttribute('alt') ?? ''));
    return names;
}
