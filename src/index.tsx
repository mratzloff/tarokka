import './index.scss';

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import Modal from 'react-modal';

import App from './components/App/App';

const root = document.getElementById('root');
if (!root) {
    throw new Error('index.html has no element with the ID "root".');
}

Modal.setAppElement(root);
createRoot(root).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
