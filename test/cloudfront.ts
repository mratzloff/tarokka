import {readFileSync} from 'node:fs';
import path from 'node:path';
import {runInNewContext} from 'node:vm';

import type {Connect, Plugin} from 'vite';

const INFRA_FOLDER = path.join(import.meta.dirname, '../infra');

/** The security headers that CloudFront adds to every answer. */
export const SECURITY_HEADERS = JSON.parse(
    readFileSync(path.join(INFRA_FOLDER, 'security-headers.json'), 'utf8'),
) as Readonly<Record<string, string>>;

/** What CloudFront gives to a function. It has only the parts that ours uses. */
export interface ViewerRequest {
    readonly headers: {readonly host: {readonly value: string}};
    uri: string;
}

/** What a function returns to answer the request itself. */
export interface ViewerResponse {
    readonly headers: {readonly location: {readonly value: string}};
    readonly statusCode: number;
    readonly statusDescription: string;
}

/** Runs infra/viewer-request.js the way CloudFront does. */
export function handleViewerRequest(host: string, uri: string): ViewerRequest | ViewerResponse {
    return handler({request: {headers: {host: {value: host}}, uri}});
}

/**
 * Makes `pnpm preview` answer like the live site: with the same security headers, addresses, and
 * redirects, and with status 404 for a page that does not exist.
 */
export function cloudFront(): Plugin {
    const middleware: Connect.NextHandleFunction = (request, response, next) => {
        for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
            response.setHeader(name, value);
        }

        const {pathname} = new URL(request.url ?? '/', 'http://localhost');
        const result = handleViewerRequest(request.headers.host ?? '', pathname);
        if ('statusCode' in result) {
            response.writeHead(result.statusCode, {location: result.headers.location.value});
            response.end();
            return;
        }
        request.url = result.uri;
        if (request.url === '/') {
            request.url = `/${DEFAULT_ROOT_OBJECT}`;
        }
        next();
    };

    return {
        apply: (_config, {isPreview}) => !!isPreview,
        // Without this, every address that does not exist answers with index.html and status 200.
        // That is what `pnpm start` needs, so this is only for the preview.
        config: () => ({appType: 'mpa'}),
        configurePreviewServer(server) {
            server.middlewares.use(middleware);

            // Everything that is a file has already been answered.
            return () => {
                server.middlewares.use((_request, response) => {
                    const folder = server.config.build.outDir;
                    response.writeHead(404, {'content-type': 'text/html'});
                    response.end(readFileSync(path.join(folder, DEFAULT_ROOT_OBJECT)));
                });
            };
        },
        name: 'cloudfront',
    };
}

/** The file for the address "/", as in infra/main.tf. */
const DEFAULT_ROOT_OBJECT = 'index.html';

const handler = runInNewContext(
    `${readFileSync(path.join(INFRA_FOLDER, 'viewer-request.js'), 'utf8')}\nhandler;`,
) as (event: {request: ViewerRequest}) => ViewerRequest | ViewerResponse;
