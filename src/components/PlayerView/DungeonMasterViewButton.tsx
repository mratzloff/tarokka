import './DungeonMasterViewButton.scss';

import {Component, type ReactNode} from 'react';

import screenImage from '../../assets/images/dm-screen.svg';
import Modal from '../Modal/Modal';

interface DungeonMasterViewButtonState {
    readonly modalOpen: boolean;
    /** Lasts until the page is reloaded. */
    readonly warningAcknowledged: boolean;
}

/** The button that opens the Dungeon Master's view, after a warning about spoilers. */
class DungeonMasterViewButton extends Component<object, DungeonMasterViewButtonState> {
    override state: DungeonMasterViewButtonState = {
        modalOpen: false,
        warningAcknowledged: false,
    };

    override render(): ReactNode {
        return (
            <>
                <Modal
                    heading="Warning"
                    isOpen={this.state.modalOpen}
                    onOkButtonClick={this.acknowledgeWarning}
                    onRequestClose={this.closeModal}
                    showCancelButton={true}
                    showOkButton={true}
                >
                    <p>
                        This button opens the Dungeon Master's view to the tarokka reading, which
                        contains <em>massive spoilers</em> for players of <i>Curse of Strahd</i>. Be
                        careful not to ruin the game for yourself or others!
                    </p>

                    <p>
                        Are you a Dungeon Master running <i>Curse of Strahd</i>?
                    </p>
                </Modal>

                <button id="dungeon-master-view-button" onClick={this.handleClick} type="button">
                    <img alt="Dungeon Master's view" height="25" src={screenImage} width="40" />
                </button>
            </>
        );
    }

    private acknowledgeWarning = (): void => {
        this.setState({modalOpen: false, warningAcknowledged: true});
        openDungeonMasterView();
    };

    private closeModal = (): void => {
        this.setState({modalOpen: false});
    };

    private handleClick = (): void => {
        if (this.state.warningAcknowledged) {
            openDungeonMasterView();
        } else {
            this.setState({modalOpen: true});
        }
    };
}

export default DungeonMasterViewButton;

/** Opens the view in a tab with a name, so that a second click goes back to the same tab. */
function openDungeonMasterView(): void {
    window.open('/dm', 'tarokka');
}
