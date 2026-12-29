import {setTimeout as sleep} from 'node:timers/promises';

import {DOMAIN, ProblemError, type Run} from './run.ts';

/** How long to wait for the live site to have the new version. */
export const patience = {attempts: 40, pause: 3000};

export interface ReleaseOptions {
    /** The CloudFront distribution to update. */
    readonly distributionId: string;
    /** Returns the version that the live site says it has, or null if it does not answer. */
    readonly publicVersion?: () => Promise<string | null>;
    readonly run: Run;
    /** The commit that the files in `build` were made from. */
    readonly version: string;
}

/**
 * Puts the files in `build` on the live site, in an order that never breaks it:
 *
 * 1. The files in `assets`. A changed file has a new name, so the old page still finds the old ones.
 * 2. The other files, such as the icons.
 * 3. index.html, which switches the site to the new files.
 * 4. Then it deletes what the site no longer has. It keeps old files in `assets`, because someone may
 *    still have the old page open. They are small, so they cost next to nothing.
 *
 * Last, it checks that the live site has the new version. To go back to an earlier version, release
 * its commit.
 */
export async function release(options: ReleaseOptions): Promise<void> {
    const {distributionId, publicVersion = readPublicVersion, run, version} = options;
    const upload = (...args: string[]): Promise<string> =>
        run('aws', ['s3', ...args, '--only-show-errors']);

    console.log(`Releasing ${version}.`);
    const assets = ['sync', 'build/assets', `${BUCKET}/assets`, '--size-only'];
    for (const [pattern, type] of Object.entries(CONTENT_TYPES)) {
        const only = ['--exclude', '*', '--include', pattern, '--content-type', type];
        await upload(...assets, ...only, '--cache-control', FOREVER);
    }
    const rest = Object.keys(CONTENT_TYPES).flatMap(pattern => ['--exclude', pattern]);
    await upload(...assets, ...rest, '--cache-control', FOREVER);

    // A Mac leaves .DS_Store files in folders.
    const others = ['sync', 'build', BUCKET];
    for (const pattern of ['*.DS_Store', 'assets/*', 'index.html']) {
        others.push('--exclude', pattern);
    }
    await upload(...others, '--cache-control', ONE_HOUR);

    const page = ['cp', 'build/index.html', `${BUCKET}/index.html`];
    await upload(...page, '--cache-control', 'no-cache', '--content-type', HTML);

    await upload(...others, '--cache-control', ONE_HOUR, '--delete');

    const invalidation = ['--distribution-id', distributionId, '--paths', '/*'];
    await run('aws', ['cloudfront', 'create-invalidation', ...invalidation]);

    for (let attempt = 0; attempt < patience.attempts; ++attempt) {
        if ((await publicVersion()) === version) {
            console.log(`https://${DOMAIN} has version ${version}.`);
            return;
        }
        await sleep(patience.pause);
    }
    throw new ProblemError(`The files are uploaded, but https://${DOMAIN} has another version.`);
}

/** Reads the version from the live site's page. */
export async function readPublicVersion(): Promise<string | null> {
    try {
        const response = await fetch(`https://${DOMAIN}/`, {signal: AbortSignal.timeout(10_000)});
        return findVersion(await response.text());
    } catch {
        return null;
    }
}

/** Finds the version in index.html, where the build puts it. */
export function findVersion(html: string): string | null {
    return /<meta name="version" content="([^"]*)"/.exec(html)?.[1] ?? null;
}

const BUCKET = `s3://${DOMAIN}`;

/** The types that the AWS command line does not always know. */
const CONTENT_TYPES = {
    '*.otf': 'font/otf',
    '*.ttf': 'font/ttf',
    '*.webp': 'image/webp',
};

/** For files whose name changes with their content. */
const FOREVER = 'public, max-age=31536000, immutable';

const HTML = 'text/html; charset=utf-8';

const ONE_HOUR = 'public, max-age=3600';
