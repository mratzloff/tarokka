import {render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';

import App from './App';

function open(address: string): void {
    window.history.replaceState(null, '', address);
    render(<App />);
}

describe('the app', () => {
    afterEach(() => {
        window.history.replaceState(null, '', '/');
    });

    it('shows the player view at /', () => {
        open('/');
        expect(screen.getAllByRole('button', {name: /card, face down$/})).toHaveLength(5);
    });

    it.each(['/dm', '/dm/'])("shows the Dungeon Master's view at %s", address => {
        open(address);
        expect(screen.getByLabelText('Removed cards')).toBeInTheDocument();
    });

    it('says so when a page does not exist, and links to the reading', () => {
        open('/nothing-here');
        expect(screen.getByText('There is no page at this address.')).toBeInTheDocument();
        expect(screen.getByRole('link', {name: 'Go to the tarokka reading'})).toHaveAttribute(
            'href',
            '/',
        );
    });
});
