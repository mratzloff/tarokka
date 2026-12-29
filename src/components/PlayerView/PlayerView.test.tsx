import {act, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi, type MockInstance} from 'vitest';

import {OtherTab} from '../../../test/channel';
import {data} from '../../data';
import type {UpdateDataMessage} from '../../messages';
import PlayerView from './PlayerView';

/** Shows the player view, and returns a tab that listens to it and its first message. */
async function open(): Promise<{first: UpdateDataMessage; tab: OtherTab}> {
    const tab = new OtherTab();
    render(<PlayerView data={data} />);
    await waitFor(() => expect(tab.messages).toHaveLength(1));
    return {first: tab.messages[0] as UpdateDataMessage, tab};
}

/** Sends a message to the player view, and returns its answer. */
async function ask(
    tab: OtherTab,
    message: Parameters<OtherTab['send']>[0],
): Promise<UpdateDataMessage> {
    const count = tab.messages.length;
    act(() => tab.send(message));
    await waitFor(() => expect(tab.messages.length).toBeGreaterThan(count));
    return tab.messages.at(-1) as UpdateDataMessage;
}

function drawnKeys(message: UpdateDataMessage): string[] {
    return message.draws.map(card => card.key);
}

/** Returns all low cards except the first two, which is one too few for a reading. */
function tooManyKeys(): string[] {
    return data.deck.low.slice(2).map(card => card.key);
}

describe('the player view', () => {
    it('shows five cards face down, without their names or what they are for', async () => {
        await open();
        const labels = ['Left', 'Top', 'Right', 'Bottom', 'Center'];
        for (const label of labels) {
            expect(
                screen.getByRole('button', {name: `${label} card, face down`}),
            ).toBeInTheDocument();
        }
        expect(document.title).toBe('Tarokka');
    });

    it('turns a card over with a click, and back again with another', async () => {
        const user = userEvent.setup();
        const {first} = await open();
        const card = screen.getByRole('button', {name: 'Left card, face down'});
        await user.click(card);
        expect(card).toHaveClass('flipped');
        expect(card).toHaveAccessibleName(`Left card: The ${first.draws[0]?.name}`);
        await user.click(card);
        expect(card).not.toHaveClass('flipped');
        expect(card).toHaveAccessibleName('Left card, face down');
    });

    it('turns a card over with the keyboard', async () => {
        const user = userEvent.setup();
        await open();
        const card = screen.getByRole('button', {name: 'Center card, face down'});
        card.focus();
        await user.keyboard('{Enter}');
        expect(card).toHaveClass('flipped');
    });

    it('sends the reading when it opens, and again when a tab asks for it', async () => {
        const {first, tab} = await open();
        expect(first).toMatchObject({error: '', type: 'update-data'});
        expect(first.draws).toHaveLength(5);
        expect(await ask(tab, {type: 'send-data'})).toEqual(first);
    });

    it('draws the locked cards', async () => {
        localStorage.setItem('sunsword', 'mercenary');
        localStorage.setItem('strahd', 'raven');
        const {first} = await open();
        expect(drawnKeys(first)[2]).toBe('mercenary');
        expect(drawnKeys(first)[4]).toBe('raven');
    });

    it('unlocks a place whose locked card is not in the deck', async () => {
        localStorage.setItem('tome', 'monk');
        localStorage.setItem('removed-cards', 'monk');
        const {first} = await open();
        expect(drawnKeys(first)).not.toContain('monk');
        expect(localStorage.getItem('tome')).toBeNull();
    });

    it('draws again without the removed cards', async () => {
        const {first, tab} = await open();
        const keys = drawnKeys(first);
        const next = await ask(tab, {keys, type: 'remove-cards'});
        expect(next.draws).toHaveLength(5);
        expect(drawnKeys(next).filter(key => keys.includes(key))).toEqual([]);
    });

    it('turns new cards face down, but leaves a locked card as it is', async () => {
        const user = userEvent.setup();
        const {first, tab} = await open();
        const [tome, ravenkind] = drawnKeys(first) as [string, string];
        localStorage.setItem('tome', tome);
        await user.click(screen.getByRole('button', {name: /^Left card/}));
        await user.click(screen.getByRole('button', {name: /^Top card/}));
        await ask(tab, {keys: [ravenkind], type: 'remove-cards'});
        expect(screen.getByRole('button', {name: /^Left card/})).toHaveClass('flipped');
        expect(screen.getByRole('button', {name: /^Top card/})).not.toHaveClass('flipped');
    });

    it('explains when the deck is too small, until there are enough cards again', async () => {
        const {tab} = await open();
        const problem = await ask(tab, {keys: tooManyKeys(), type: 'remove-cards'});
        expect(problem.draws).toEqual([]);
        expect(problem.error).toMatch(/^The deck is too small/);
        expect(within(screen.getByRole('dialog')).getByText(problem.error)).toBeInTheDocument();

        const solved = await ask(tab, {keys: [], type: 'remove-cards'});
        expect(solved.draws).toHaveLength(5);
        expect(solved.error).toBe('');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('changes the artwork without a new reading, and remembers it', async () => {
        const {first, tab} = await open();
        act(() => tab.send({key: 'gale-force-nine', type: 'change-artwork'}));
        await waitFor(() =>
            expect(document.getElementById('cards')).toHaveClass('gale-force-nine'),
        );
        expect(localStorage.getItem('artwork')).toBe('gale-force-nine');
        expect(await ask(tab, {type: 'send-data'})).toEqual(first);
    });

    it('ignores the reading of another player view', async () => {
        const {first, tab} = await open();
        act(() => tab.send({draws: [], error: 'Something else', type: 'update-data'}));
        expect(await ask(tab, {type: 'send-data'})).toEqual(first);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('stops listening when it closes', async () => {
        const tab = new OtherTab();
        const {unmount} = render(
            <StrictMode>
                <PlayerView data={data} />
            </StrictMode>,
        );
        await waitFor(() => expect(tab.messages.length).toBeGreaterThan(0));
        unmount();
        const count = tab.messages.length;
        tab.send({type: 'send-data'});
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(tab.messages).toHaveLength(count);
    });
});

describe("the button for the Dungeon Master's view", () => {
    let openWindow: MockInstance<typeof window.open>;

    beforeEach(() => {
        openWindow = vi.spyOn(window, 'open').mockReturnValue(null);
    });

    afterEach(() => {
        openWindow.mockRestore();
    });

    it('warns about spoilers once before it opens the view', async () => {
        const user = userEvent.setup();
        await open();
        const button = screen.getByRole('button', {name: "Dungeon Master's view"});
        await user.click(button);
        const dialog = screen.getByRole('dialog', {name: 'Warning'});
        expect(dialog).toHaveTextContent('massive spoilers');
        expect(openWindow).not.toHaveBeenCalled();

        await user.click(within(dialog).getByRole('button', {name: 'OK'}));
        expect(openWindow).toHaveBeenCalledExactlyOnceWith('/dm', 'tarokka');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

        await user.click(button);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(openWindow).toHaveBeenCalledTimes(2);
    });

    it.each(['Cancel', 'Escape'])('does not open the view after %s', async way => {
        const user = userEvent.setup();
        await open();
        await user.click(screen.getByRole('button', {name: "Dungeon Master's view"}));
        if (way === 'Escape') {
            await user.keyboard('{Escape}');
        } else {
            await user.click(screen.getByRole('button', {name: 'Cancel'}));
        }
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(openWindow).not.toHaveBeenCalled();
    });
});
