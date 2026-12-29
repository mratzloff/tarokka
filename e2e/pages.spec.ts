import {AxeBuilder} from '@axe-core/playwright';

import {SECURITY_HEADERS} from '../test/cloudfront';
import {expect, openBothViews, test} from './test';

const SIZES = [
    {height: 1000, name: 'a big screen', width: 1440},
    {height: 720, name: 'a laptop', width: 1280},
    {height: 740, name: 'a phone', width: 390},
    {height: 390, name: 'a phone on its side', width: 740},
];

for (const {name, ...viewport} of SIZES) {
    test(`everything fits on ${name}`, async ({page}) => {
        await page.setViewportSize(viewport);
        const {dm, player} = await openBothViews(page);

        const layout = await player.evaluate(() => {
            const cards = [...document.querySelectorAll('.card')].map(card =>
                card.getBoundingClientRect(),
            );
            const view = document.querySelector('#player-view')?.getBoundingClientRect();
            return {
                backgroundHeight: view?.height ?? 0,
                contentHeight: document.documentElement.scrollHeight,
                contentWidth: document.documentElement.scrollWidth,
                left: Math.min(...cards.map(card => card.left)),
                right: Math.max(...cards.map(card => card.right)),
                smallest: Math.min(...cards.map(card => card.width)),
            };
        });
        expect(layout.contentWidth).toBeLessThanOrEqual(viewport.width);
        expect(layout.left).toBeGreaterThanOrEqual(0);
        expect(layout.right).toBeLessThanOrEqual(viewport.width);
        expect(layout.smallest).toBeGreaterThan(90);
        // The background covers the whole page, with no white area below it.
        expect(layout.backgroundHeight).toBeGreaterThanOrEqual(layout.contentHeight - 1);

        await player.getByRole('button', {name: "Dungeon Master's view"}).click();
        const dialog = await player.getByRole('dialog').boundingBox();
        expect(dialog?.x).toBeGreaterThanOrEqual(0);
        expect(dialog?.y).toBeGreaterThanOrEqual(0);
        expect((dialog?.x ?? 0) + (dialog?.width ?? 0)).toBeLessThanOrEqual(viewport.width);

        const width = await dm.evaluate(() => document.documentElement.scrollWidth);
        expect(width).toBeLessThanOrEqual(await dm.evaluate(() => window.innerWidth));
    });
}

test('both views work for people who use a screen reader or a keyboard', async ({page}) => {
    const {dm, player} = await openBothViews(page);
    for (const view of [player, dm]) {
        const {violations} = await new AxeBuilder({page: view}).analyze();
        expect(violations.map(({id, nodes}) => [id, nodes.map(node => node.html)])).toEqual([]);
    }

    await player.getByRole('button', {name: "Dungeon Master's view"}).click();
    const {violations} = await new AxeBuilder({page: player}).analyze();
    expect(violations.map(({id, nodes}) => [id, nodes.map(node => node.html)])).toEqual([]);
});

test('a page that does not exist says so', async ({errors, page}) => {
    const response = await page.goto('/nothing-here');
    expect(response?.status()).toBe(404);
    // The browser logs the status of the page itself.
    errors.length = 0;
    await page.getByRole('link', {name: 'Go to the tarokka reading'}).click();
    await expect(page.getByRole('button', {name: /face down$/})).toHaveCount(5);
});

test('every page has the security headers', async ({request}) => {
    for (const address of ['/', '/dm', '/nothing-here']) {
        const headers = (await request.get(address)).headers();
        expect(headers).toMatchObject(SECURITY_HEADERS);
    }
});
