import './DungeonMasterView.scss';

import {Component, type ReactNode} from 'react';

import {getCardImage} from '../../cardImages';
import {CHANNEL_NAME, type Message} from '../../messages';
import {
    getArtworkKey,
    getLockedKeys,
    getRemovedKeys,
    lockCard,
    saveArtworkKey,
    saveRemovedKeys,
    unlockCard,
} from '../../settings';
import type {Data, DeckCard, SpreadCard} from '../../types';
import Modal from '../Modal/Modal';
import ArtworkChanger from './ArtworkChanger';
import CardRemover from './CardRemover';
import LockButton from './LockButton';
import {AllyScript, StrahdScript, TreasureScript} from './scripts';

interface DungeonMasterViewProps {
    readonly data: Data;
}

interface DungeonMasterViewState {
    readonly artworkKey: string;
    /** One card for each place in the spread, or none if there is no reading. */
    readonly draws: readonly DeckCard[];
    readonly error: string;
    /** Whether no player view has answered for a while. */
    readonly isPlayerViewMissing: boolean;
    readonly lockedKeys: readonly (string | null)[];
    readonly modalOpen: boolean;
    readonly removedKeys: readonly string[];
}

/** What the Dungeon Master reads aloud for a tarokka reading, and the settings for it. */
class DungeonMasterView extends Component<DungeonMasterViewProps, DungeonMasterViewState> {
    constructor(props: DungeonMasterViewProps) {
        super(props);

        this.state = {
            artworkKey: getArtworkKey(props.data.artwork),
            draws: [],
            error: '',
            isPlayerViewMissing: false,
            lockedKeys: getLockedKeys(props.data.spread),
            modalOpen: false,
            removedKeys: getRemovedKeys(),
        };
    }

    override componentDidMount(): void {
        document.title = `Tarokka - Dungeon Master's View`;

        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent<Message>) => {
            this.handleMessage(event.data);
        };
        this.send({type: 'send-data'});
        this.timeout = setTimeout(() => {
            this.setState({isPlayerViewMissing: true});
        }, ANSWER_TIME);
    }

    override componentWillUnmount(): void {
        clearTimeout(this.timeout);
        this.channel?.close();
        this.channel = null;
    }

    override render(): ReactNode {
        const {artworkKey, error, isPlayerViewMissing, modalOpen, removedKeys} = this.state;
        const {artwork, deck, spread} = this.props.data;

        return (
            <>
                <Modal
                    cancelButtonLabel="OK"
                    heading="Warning"
                    isOpen={modalOpen}
                    onRequestClose={this.closeModal}
                    showCancelButton={true}
                >
                    <p>{error}</p>
                </Modal>

                <main id="dungeon-master-view">
                    <h1 className="visually-hidden">Dungeon Master's view</h1>
                    <div id="form">
                        <ArtworkChanger
                            artwork={artwork}
                            artworkKey={artworkKey}
                            className="form-field"
                            onChange={this.handleArtworkChange}
                        />
                        <CardRemover
                            className="form-field"
                            deck={deck}
                            onChange={this.handleRemovedCardsChange}
                            removedKeys={removedKeys}
                        />
                    </div>
                    <article>
                        {spread.map(this.renderCard)}
                        {isPlayerViewMissing && (
                            <p>
                                There is no reading to show yet. Open the{' '}
                                <a href="/" target="_blank">
                                    player view
                                </a>{' '}
                                in another tab of this browser, and its cards will appear here.
                            </p>
                        )}
                    </article>
                </main>
            </>
        );
    }

    /** Used to talk to the player view. */
    private channel: BroadcastChannel | null = null;

    private timeout: ReturnType<typeof setTimeout> | undefined;

    private closeModal = (): void => {
        this.setState({modalOpen: false});
    };

    private handleArtworkChange = (key: string): void => {
        // The player view may not be open, so save it here too.
        saveArtworkKey(key);
        this.setState({artworkKey: key});
        this.send({key, type: 'change-artwork'});
    };

    private handleLockButtonClick(place: SpreadCard, cardKey: string, wasLocked: boolean): void {
        if (wasLocked) {
            unlockCard(place);
        } else {
            lockCard(place, cardKey);
        }
        this.setState({lockedKeys: getLockedKeys(this.props.data.spread)});
    }

    private handleMessage(message: Message): void {
        // Other Dungeon Master's views use the same channel, but their messages are for the player view.
        if (message.type !== 'update-data') {
            return;
        }

        clearTimeout(this.timeout);
        this.setState({
            draws: message.draws,
            error: message.error,
            isPlayerViewMissing: false,
            lockedKeys: getLockedKeys(this.props.data.spread),
            modalOpen: message.error !== '',
        });
    }

    private handleRemovedCardsChange = (keys: string[]): void => {
        const {spread} = this.props.data;
        for (const [index, lockedKey] of getLockedKeys(spread).entries()) {
            const place = spread[index];
            if (place && lockedKey && keys.includes(lockedKey)) {
                unlockCard(place);
            }
        }

        saveRemovedKeys(keys);
        this.setState({lockedKeys: getLockedKeys(spread), removedKeys: keys});
        this.send({keys, type: 'remove-cards'});
    };

    private renderCard = (place: SpreadCard, index: number): ReactNode => {
        const draw = this.state.draws[index];
        if (!draw) {
            return null;
        }

        let name = `The ${place.name}`;
        if (place.key === 'ally' || place.key === 'strahd') {
            name = place.name;
        }
        const locked = this.state.lockedKeys[index] === draw.key;

        return (
            <section key={place.key}>
                <h2>
                    {name}
                    <LockButton
                        locked={locked}
                        name={name}
                        onClick={() => this.handleLockButtonClick(place, draw.key, locked)}
                    />
                </h2>
                <div className="card">
                    <img
                        alt={`The ${draw.name}`}
                        src={getCardImage(this.state.artworkKey, draw.key)}
                    />
                    <div className="script">{renderScript(place, draw)}</div>
                </div>
            </section>
        );
    };

    private send(message: Message): void {
        this.channel?.postMessage(message);
    }
}

export default DungeonMasterView;

/** How long to wait for a player view to answer before asking for one, in milliseconds. */
const ANSWER_TIME = 1000;

function renderScript(place: SpreadCard, draw: DeckCard): ReactNode {
    if ('suit' in draw) {
        return <TreasureScript draw={draw} place={place} />;
    }
    if (place.key === 'ally') {
        return <AllyScript draw={draw} place={place} />;
    }
    return <StrahdScript draw={draw} place={place} />;
}
