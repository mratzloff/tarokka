import {Component, type ReactNode} from 'react';

import {cardBackImage, getCardImage} from '../../cardImages';
import type {DeckCard, SpreadCard} from '../../types';

interface CardProps {
    readonly artworkKey: string;
    readonly card: SpreadCard;
    /** The card that was drawn for this place, or undefined if there is no reading. */
    readonly draw: DeckCard | undefined;
}

interface CardState {
    readonly isFlipped: boolean;
}

/** A tarokka card in the spread. It starts face down, and a click turns it over. */
class Card extends Component<CardProps, CardState> {
    override state: CardState = {isFlipped: false};

    override render(): ReactNode {
        const {artworkKey, card, draw} = this.props;

        const classes = ['card-container'];
        if (this.state.isFlipped) {
            classes.push('flipped');
        }

        let frontImage: string | undefined;
        if (draw) {
            frontImage = `url(${getCardImage(artworkKey, draw.key)})`;
        }

        return (
            <button
                aria-label={this.getLabel()}
                className={classes.join(' ')}
                id={card.key}
                onClick={this.handleClick}
                type="button"
            >
                <span className="card">
                    <span className="back" style={{backgroundImage: `url(${cardBackImage})`}} />
                    <span className="front" style={{backgroundImage: frontImage}} />
                </span>
            </button>
        );
    }

    /** Describes the card without the name of its place, because players do not know that yet. */
    private getLabel(): string {
        const {card, draw} = this.props;
        if (this.state.isFlipped && draw) {
            return `${card.position} card: The ${draw.name}`;
        }
        return `${card.position} card, face down`;
    }

    private handleClick = (): void => {
        this.setState(({isFlipped}) => ({isFlipped: !isFlipped}));
    };
}

export default Card;
