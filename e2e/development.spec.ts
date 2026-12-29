import {expect, test} from './test';

test("`pnpm start` serves both views, and the button opens the Dungeon Master's view", async ({
    page,
}) => {
    await page.goto('/');
    await page.getByRole('button', {name: "Dungeon Master's view"}).click();
    const popup = page.waitForEvent('popup');
    await page.getByRole('dialog').getByRole('button', {name: 'OK'}).click();
    const dm = await popup;
    await expect(dm.getByRole('heading', {level: 2})).toHaveCount(5);
});

test('`pnpm start` shows the page for an address that does not exist', async ({page}) => {
    await page.goto('/nothing-here');
    await expect(page.getByRole('link', {name: 'Go to the tarokka reading'})).toBeVisible();
});
