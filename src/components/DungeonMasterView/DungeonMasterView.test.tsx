import {act, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it} from 'vitest';

import {OtherTab} from '../../../test/channel';
import {data} from '../../data';
import type {DeckCard} from '../../types';
import DungeonMasterView from './DungeonMasterView';

/** Finds cards by their keys. */
function cards(...keys: string[]): DeckCard[] {
    const all: DeckCard[] = [...data.deck.high, ...data.deck.low];
    return keys.map(key => {
        const card = all.find(each => each.key === key);
        if (!card) {
            throw new Error(`There is no card "${key}".`);
        }
        return card;
    });
}

/** Shows the view, and sends it a reading. */
async function open(keys = ['monk', 'mercenary', 'warrior', 'ghost', 'raven']): Promise<OtherTab> {
    const tab = new OtherTab();
    render(<DungeonMasterView data={data} />);
    await sendReading(tab, keys);
    return tab;
}

async function sendReading(tab: OtherTab, keys: string[]): Promise<void> {
    act(() => tab.send({draws: cards(...keys), error: '', type: 'update-data'}));
    const [first] = cards(...keys);
    await screen.findByRole('img', {name: `The ${first?.name}`});
}

/** Returns the part of the page about one place in the spread. */
function section(name: string): HTMLElement {
    const heading = screen.getByRole('heading', {name: new RegExp(`^${name}`)});
    const element = heading.closest('section');
    if (!element) {
        throw new Error(`"${name}" is not in a section.`);
    }
    return element;
}

describe("the Dungeon Master's view", () => {
    it('asks for the reading when it opens', async () => {
        const tab = await open();
        expect(tab.messages).toEqual([{type: 'send-data'}]);
        expect(document.title).toBe("Tarokka - Dungeon Master's View");
    });

    it('says what to do when no player view is open, until there is one', async () => {
        const tab = new OtherTab();
        render(<DungeonMasterView data={data} />);
        expect(screen.queryByText(/There is no reading/)).not.toBeInTheDocument();
        await screen.findByText(/There is no reading/, undefined, {timeout: 2000});
        expect(screen.getByRole('link', {name: 'player view'})).toHaveAttribute('href', '/');
        await sendReading(tab, ['monk', 'mercenary', 'warrior', 'ghost', 'raven']);
        expect(screen.queryByText(/There is no reading/)).not.toBeInTheDocument();
    });

    it('tells the Dungeon Master what to say and where each treasure is', async () => {
        await open();
        const tome = section('The Tome of Strahd');
        expect(tome).toHaveTextContent('Say: "This card tells of history.');
        expect(tome).toHaveTextContent('Reveal: The 1 of Glyphs — The Monk');
        expect(tome).toHaveTextContent('Say: "The treasure you seek is hidden behind the sun');
        expect(tome).toHaveTextContent('The Tome of Strahd lies in the main hall of the Abbey');
        expect(section('The Holy Symbol of Ravenkind')).toHaveTextContent(
            'Reveal: The 4 of Swords — The Mercenary',
        );
        expect(section('The Sunsword')).toHaveTextContent(
            'Reveal: The Master of Swords — The Warrior',
        );
    });

    it("tells where Strahd is, and lets the Dungeon Master choose between Strahd's enemies", async () => {
        await open();
        const enemy = section("Strahd's Enemy");
        expect(enemy).toHaveTextContent('Reveal: The Ghost');
        expect(enemy).toHaveTextContent('Pick one: Sir Godfrey Gwilym or Sir Klutz:');
        expect(within(enemy).getByText('Sir Klutz.')).toBeInTheDocument();
        const strahd = section('Strahd (?:Unl|L)ock');
        expect(strahd).toHaveTextContent('Reveal: The Raven');
        expect(strahd).toHaveTextContent('Strahd faces the characters in the tomb of King Barov');
    });

    it('does not offer a choice when there is only one ally', async () => {
        await open(['monk', 'mercenary', 'warrior', 'beast', 'raven']);
        const enemy = section("Strahd's Enemy");
        expect(enemy).not.toHaveTextContent('Pick one');
        expect(enemy).toHaveTextContent('This card refers to the werewolf Zuleika Toranescu');
    });

    it('locks and unlocks a card', async () => {
        const user = userEvent.setup();
        await open();
        await user.click(screen.getByRole('button', {name: 'Lock The Sunsword'}));
        expect(localStorage.getItem('sunsword')).toBe('warrior');
        await user.click(screen.getByRole('button', {name: 'Unlock The Sunsword'}));
        expect(localStorage.getItem('sunsword')).toBeNull();
        expect(screen.getByRole('button', {name: 'Lock The Sunsword'})).toBeInTheDocument();
    });

    it('shows which cards were locked before', async () => {
        localStorage.setItem('strahd', 'raven');
        await open();
        expect(screen.getByRole('button', {name: 'Unlock Strahd'})).toHaveClass('locked');
    });

    it('changes the artwork, and saves it even if no player view is open', async () => {
        const user = userEvent.setup();
        const tab = await open();
        const before = screen.getByRole('img', {name: 'The Monk'}).getAttribute('src');
        await user.click(screen.getByLabelText('Artwork'));
        await user.click(screen.getByRole('option', {name: 'Gale Force Nine'}));
        expect(localStorage.getItem('artwork')).toBe('gale-force-nine');
        expect(screen.getByRole('img', {name: 'The Monk'})).not.toHaveAttribute('src', before);
        await waitFor(() =>
            expect(tab.messages).toContainEqual({key: 'gale-force-nine', type: 'change-artwork'}),
        );
    });

    it('removes cards from the deck, and puts them back', async () => {
        const user = userEvent.setup();
        const tab = await open();
        const field = screen.getByLabelText('Removed cards');
        await user.type(field, 'berserker{Enter}');
        await user.type(field, 'beast{Enter}');
        expect(localStorage.getItem('removed-cards')).toBe('berserker,beast');
        await user.click(screen.getByRole('button', {name: 'Remove The Berserker'}));
        expect(localStorage.getItem('removed-cards')).toBe('beast');
        await waitFor(() =>
            expect(tab.messages.slice(1)).toEqual([
                {keys: ['berserker'], type: 'remove-cards'},
                {keys: ['berserker', 'beast'], type: 'remove-cards'},
                {keys: ['beast'], type: 'remove-cards'},
            ]),
        );
    });

    it('unlocks a card when it is removed from the deck', async () => {
        const user = userEvent.setup();
        localStorage.setItem('tome', 'monk');
        localStorage.setItem('strahd', 'raven');
        await open();
        await user.type(screen.getByLabelText('Removed cards'), 'monk{Enter}');
        expect(localStorage.getItem('tome')).toBeNull();
        expect(localStorage.getItem('strahd')).toBe('raven');
    });

    it('shows the cards that were removed before', async () => {
        localStorage.setItem('removed-cards', 'ghost,priest,joker');
        await open(['monk', 'mercenary', 'warrior', 'beast', 'raven']);
        expect(screen.getByText('The Ghost')).toBeInTheDocument();
        expect(screen.getByText('The Priest')).toBeInTheDocument();
    });

    it('shows a problem from the player view, and hides the old reading', async () => {
        const user = userEvent.setup();
        const tab = await open();
        act(() => tab.send({draws: [], error: 'The deck is too small.', type: 'update-data'}));
        const dialog = await screen.findByRole('dialog', {name: 'Warning'});
        expect(dialog).toHaveTextContent('The deck is too small.');
        await user.click(within(dialog).getByRole('button', {name: 'OK'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(screen.queryByRole('heading', {level: 2})).not.toBeInTheDocument();
        expect(screen.queryByText(/There is no reading/)).not.toBeInTheDocument();
    });

    it("keeps its reading when another Dungeon Master's view sends a message", async () => {
        const tab = await open();
        act(() => {
            tab.send({type: 'send-data'});
            tab.send({key: 'gale-force-nine', type: 'change-artwork'});
            tab.send({keys: ['ghost'], type: 'remove-cards'});
        });
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(screen.getAllByRole('heading', {level: 2})).toHaveLength(5);
    });
});
