import './PlayerView.scss';

import {Component, type ReactNode} from 'react';

import backgroundImage from '../../assets/images/background.jpg?format=webp&quality=80';
import {CHANNEL_NAME, type Message} from '../../messages';
import {drawReading, removeCards} from '../../reading';
import {
    getArtworkKey,
    getLockedKeys,
    getRemovedKeys,
    saveArtworkKey,
    unlockCard,
} from '../../settings';
import type {Data, DeckCard, SpreadCard} from '../../types';
import Modal from '../Modal/Modal';
import Card from './Card';
import DungeonMasterViewButton from './DungeonMasterViewButton';

interface PlayerViewProps {
    readonly data: Data;
}

interface PlayerViewState {
    readonly artworkKey: string;
    /** One card for each place in the spread, or none if there is an error. */
    readonly draws: readonly DeckCard[];
    readonly error: string;
}

/** The spread, or arrangement of cards, for a tarokka reading. */
class PlayerView extends Component<PlayerViewProps, PlayerViewState> {
    constructor(props: PlayerViewProps) {
        super(props);

        this.state = {
            artworkKey: getArtworkKey(props.data.artwork),
            ...this.draw(getRemovedKeys()),
        };
    }

    override componentDidMount(): void {
        document.title = 'Tarokka';

        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent<Message>) => {
            this.handleMessage(event.data);
        };
        this.sendData();
    }

    override componentDidUpdate(_props: PlayerViewProps, previous: PlayerViewState): void {
        if (this.state.draws !== previous.draws) {
            this.sendData();
        }
    }

    override componentWillUnmount(): void {
        this.channel?.close();
        this.channel = null;
    }

    override render(): ReactNode {
        return (
            <>
                <Modal heading="Warning" isOpen={!!this.state.error}>
                    <p>{this.state.error}</p>
                    <p>This message will close automatically.</p>
                </Modal>

                <main id="player-view" style={{backgroundImage: `url(${backgroundImage})`}}>
                    <h1 className="visually-hidden">Tarokka reading</h1>
                    <DungeonMasterViewButton />
                    <div id="cards" className={this.state.artworkKey}>
                        {this.props.data.spread.map(this.renderCard)}
                    </div>
                </main>
            </>
        );
    }

    /** Used to talk to the Dungeon Master's view. */
    private channel: BroadcastChannel | null = null;

    /** Draws a new reading. The locked cards stay the same. */
    private draw(removedKeys: readonly string[]): Pick<PlayerViewState, 'draws' | 'error'> {
        const {deck, spread} = this.props.data;
        const lockedKeys = getLockedKeys(spread);
        const draws = drawReading(removeCards(deck, removedKeys), spread, lockedKeys);
        if (!draws) {
            return {draws: [], error: DECK_TOO_SMALL};
        }

        // Unlock the places that could not get their locked card.
        for (const [index, place] of spread.entries()) {
            if (lockedKeys[index] && lockedKeys[index] !== draws[index]?.key) {
                unlockCard(place);
            }
        }
        return {draws, error: ''};
    }

    private handleMessage(message: Message): void {
        switch (message.type) {
            case 'change-artwork':
                saveArtworkKey(message.key);
                this.setState({artworkKey: getArtworkKey(this.props.data.artwork)});
                break;
            case 'remove-cards':
                this.setState(this.draw(message.keys));
                break;
            case 'send-data':
                this.sendData();
                break;
            case 'update-data': // From another player view
                break;
        }
    }

    private renderCard = (card: SpreadCard, index: number): ReactNode => {
        const draw = this.state.draws[index];
        return (
            <Card
                artworkKey={this.state.artworkKey}
                card={card}
                draw={draw}
                // A different card is a new element, so that it starts face down.
                key={`${card.key}-${draw?.key ?? 'none'}`}
            />
        );
    };

    /** Sends the reading to the Dungeon Master's view. */
    private sendData(): void {
        const {draws, error} = this.state;
        this.channel?.postMessage({draws, error, type: 'update-data'} satisfies Message);
    }
}

export default PlayerView;

const DECK_TOO_SMALL =
    `The deck is too small and there aren't enough cards for a reading. Please re-add some high or ` +
    `low cards that were previously removed in the Dungeon Master's view.`;
