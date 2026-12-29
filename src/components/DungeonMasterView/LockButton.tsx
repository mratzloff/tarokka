import './LockButton.scss';

import type {JSX} from 'react';

interface LockButtonProps {
    readonly locked: boolean;
    /** What the button locks, for people who use a screen reader. */
    readonly name: string;
    readonly onClick: () => void;
}

/** Locks or unlocks a card, so that every reading has the same card in that place. */
function LockButton({locked, name, onClick}: LockButtonProps): JSX.Element {
    let className = 'lock';
    let label = 'Lock';
    if (locked) {
        className = 'lock locked';
        label = 'Unlock';
    }

    return (
        <button
            aria-label={`${label} ${name}`}
            className={className}
            onClick={onClick}
            type="button"
        >
            {label}
        </button>
    );
}

export default LockButton;
