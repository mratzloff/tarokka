import './Modal.scss';

import type {JSX, ReactNode} from 'react';
import ReactModal from 'react-modal';

interface ModalProps {
    readonly cancelButtonLabel?: string;
    readonly children: ReactNode;
    readonly heading: string;
    readonly isOpen: boolean;
    readonly okButtonLabel?: string;
    readonly onOkButtonClick?: () => void;
    readonly onRequestClose?: () => void;
    readonly showCancelButton?: boolean;
    readonly showOkButton?: boolean;
}

/** A message in front of the page. It can have a button to agree and one to close it. */
function Modal({
    cancelButtonLabel = 'Cancel',
    children,
    heading,
    isOpen,
    okButtonLabel = 'OK',
    onOkButtonClick,
    onRequestClose,
    showCancelButton = false,
    showOkButton = false,
}: ModalProps): JSX.Element {
    return (
        <ReactModal
            className="modal"
            contentLabel={heading}
            isOpen={isOpen}
            onRequestClose={onRequestClose}
            overlayClassName="modal-overlay"
        >
            <div className="modal-content">
                <div className="modal-heading">{heading}</div>
                <div className="modal-body">{children}</div>
            </div>
            {(showOkButton || showCancelButton) && (
                <div className="modal-buttons">
                    {showOkButton && (
                        <button onClick={onOkButtonClick} type="button">
                            {okButtonLabel}
                        </button>
                    )}
                    {showCancelButton && (
                        <button onClick={onRequestClose} type="button">
                            {cancelButtonLabel}
                        </button>
                    )}
                </div>
            )}
        </ReactModal>
    );
}

export default Modal;
