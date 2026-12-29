import {describe, expect, it} from 'vitest';

import {handleViewerRequest} from '../test/cloudfront';

describe('the CloudFront function', () => {
    it.each(['/dm', '/dm/'])("sends index.html for the Dungeon Master's view at %s", address => {
        expect(handleViewerRequest('tarokka.com', address)).toMatchObject({uri: '/index.html'});
    });

    it.each(['/', '/index.html', '/assets/monk-abc.webp', '/dm-screen.svg', '/nothing-here'])(
        'does not change %s',
        address => {
            expect(handleViewerRequest('tarokka.com', address)).toMatchObject({uri: address});
        },
    );

    it('redirects www to the main address, and keeps the page', () => {
        expect(handleViewerRequest('www.tarokka.com', '/dm')).toEqual({
            headers: {location: {value: 'https://tarokka.com/dm'}},
            statusCode: 301,
            statusDescription: 'Moved Permanently',
        });
    });
});
