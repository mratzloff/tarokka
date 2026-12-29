import './App.scss';

import type {JSX} from 'react';
import {BrowserRouter, Route, Routes} from 'react-router';

import {data} from '../../data';
import DungeonMasterView from '../DungeonMasterView/DungeonMasterView';
import NotFound from '../NotFound/NotFound';
import PlayerView from '../PlayerView/PlayerView';

/** The top-level application. */
function App(): JSX.Element {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<PlayerView data={data} />} />
                <Route path="/dm" element={<DungeonMasterView data={data} />} />
                <Route path="*" element={<NotFound />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
