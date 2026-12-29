import {expect, openBothViews, readCardNames, test} from './test';

const POSITIONS = ['Left', 'Top', 'Right', 'Bottom', 'Center'];

test("the Dungeon Master's view shows the cards that the players see", async ({page}) => {
    const {dm, player} = await openBothViews(page);
    const names = await readCardNames(dm);
    expect(new Set(names).size).toBe(5);

    for (const [index, position] of POSITIONS.entries()) {
        await player.getByRole('button', {name: `${position} card, face down`}).click();
        await expect(
            player.getByRole('button', {name: `${position} card: ${names[index]}`, exact: true}),
        ).toBeVisible();
    }
});

test('a card turns over and shows its front', async ({page}) => {
    await page.goto('/');
    const card = page.getByRole('button', {name: 'Left card, face down'});
    await card.click();
    // A half turn around the vertical axis mirrors the card, so the first number is -1.
    await expect
        .poll(() =>
            page
                .locator('#tome .card')
                .evaluate(element =>
                    Math.round(new DOMMatrix(getComputedStyle(element).transform).a),
                ),
        )
        .toBe(-1);
    const image = await page
        .locator('#tome .front')
        .evaluate(element => getComputedStyle(element).backgroundImage.slice(5, -2));
    const response = await page.request.get(image);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/webp');
});

test('a new player view gives the Dungeon Master a new reading', async ({page}) => {
    const {dm, player} = await openBothViews(page);
    const before = await readCardNames(dm);
    await player.reload();
    await expect.poll(() => readCardNames(dm)).not.toEqual(before);
});

test("the reading comes back when the Dungeon Master's view is reloaded", async ({page}) => {
    const {dm} = await openBothViews(page);
    const before = await readCardNames(dm);
    await dm.reload();
    await expect(dm.getByRole('heading', {level: 2})).toHaveCount(5);
    expect(await readCardNames(dm)).toEqual(before);
});

test('locked cards stay in every reading, and no reading has a card twice', async ({page}) => {
    const {dm, player} = await openBothViews(page);
    const [, , sunsword, , strahd] = await readCardNames(dm);
    await dm.getByRole('button', {name: 'Lock The Sunsword'}).click();
    await dm.getByRole('button', {name: 'Lock Strahd', exact: true}).click();

    for (let count = 0; count < 5; ++count) {
        const before = await readCardNames(dm);
        await player.reload();
        await expect.poll(() => readCardNames(dm)).not.toEqual(before);
        const names = await readCardNames(dm);
        expect(names[2]).toBe(sunsword);
        expect(names[4]).toBe(strahd);
        expect(new Set(names).size).toBe(5);
    }
});

test('a removed card leaves the reading, and new cards start face down', async ({page}) => {
    const {dm, player} = await openBothViews(page);
    const [tome = ''] = await readCardNames(dm);
    await player.getByRole('button', {name: /^Left card/}).click();

    await dm.getByLabel('Removed cards').fill(tome);
    await dm.keyboard.press('Enter');
    await expect.poll(() => readCardNames(dm)).not.toContain(tome);
    await expect(player.getByRole('button', {name: 'Left card, face down'})).toBeVisible();

    await player.reload();
    await dm.reload();
    await expect(dm.getByRole('button', {name: `Remove ${tome}`})).toBeVisible();
    await expect(dm.getByRole('heading', {level: 2})).toHaveCount(5);
    expect(await readCardNames(dm)).not.toContain(tome);
});

test('both views explain when there are too few cards', async ({page}) => {
    await page.addInitScript(() => {
        const highCards = [
            ...['artifact', 'beast', 'broken-one', 'darklord', 'donjon', 'executioner', 'ghost'],
            ...['horseman', 'innocent', 'marionette', 'mists', 'raven', 'seer'],
        ];
        localStorage.setItem('removed-cards', highCards.join(','));
    });
    await page.goto('/');
    await expect(page.getByRole('dialog')).toContainText('The deck is too small');

    const dm = await page.context().newPage();
    await dm.goto('/dm');
    await expect(dm.getByRole('dialog')).toContainText('The deck is too small');
    await dm.getByRole('button', {name: 'OK'}).click();

    await dm.getByRole('button', {name: 'Remove The Ghost'}).click();
    await expect(dm.getByRole('heading', {level: 2})).toHaveCount(5);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the artwork changes in both views, and stays after a reload', async ({page}) => {
    const {dm, player} = await openBothViews(page);
    await dm.getByLabel('Artwork').click();
    await dm.getByRole('option', {name: 'Gale Force Nine (colorized)'}).click();
    await expect(player.locator('#cards')).toHaveClass('gale-force-nine-colorized');
    await player.reload();
    await expect(player.locator('#cards')).toHaveClass('gale-force-nine-colorized');
});

test("the button opens the Dungeon Master's view in one other tab", async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: "Dungeon Master's view"}).click();
    const opened = page.waitForEvent('popup');
    await page.getByRole('button', {name: 'OK'}).click();
    const dm = await opened;
    await expect(dm).toHaveTitle("Tarokka - Dungeon Master's View");
    await expect(dm.getByRole('heading', {level: 2})).toHaveCount(5);

    await page.getByRole('button', {name: "Dungeon Master's view"}).click();
    await expect(dm.getByRole('heading', {level: 2})).toHaveCount(5);
    expect(page.context().pages()).toHaveLength(2);
});
