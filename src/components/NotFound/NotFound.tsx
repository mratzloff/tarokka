import './NotFound.scss';

import type {JSX} from 'react';

/** The page for any address that does not exist. */
function NotFound(): JSX.Element {
    return (
        <main id="not-found">
            <h1>Lost in the mists</h1>
            <p>There is no page at this address.</p>
            <p>
                <a href="/">Go to the tarokka reading</a>
            </p>
        </main>
    );
}

export default NotFound;
