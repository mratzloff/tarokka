import {beforeEach, describe, expect, it, vi} from 'vitest';

import {findVersion, patience, release} from './release.ts';
import {awsEnvironment, type Run} from './run.ts';

/** Records the commands of a release. Fails the first one that contains `failing`. */
function createRun(failing?: string): {commands: string[]; run: Run} {
    const commands: string[] = [];
    const run: Run = (program, args) => {
        const command = [program, ...args].join(' ');
        if (failing && command.includes(failing)) {
            return Promise.reject(new Error('It failed.'));
        }
        commands.push(command);
        return Promise.resolve('');
    };
    return {commands, run};
}

const answer = (version: string | null) => () => Promise.resolve(version);

describe('a release', () => {
    beforeEach(() => {
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        patience.attempts = 3;
        patience.pause = 1;
    });

    it('uploads the page after everything that it needs, and deletes old files last', async () => {
        const {commands, run} = createRun();
        await release({distributionId: 'D1', publicVersion: answer('new'), run, version: 'new'});

        const steps = commands.map(command => {
            if (command.includes('build/index.html')) {
                return 'page';
            }
            if (command.includes('create-invalidation')) {
                return 'refresh CloudFront';
            }
            if (command.includes('--delete')) {
                return 'delete';
            }
            if (command.includes('build/assets')) {
                return 'assets';
            }
            return 'other files';
        });
        expect(steps).toEqual([
            'assets',
            'assets',
            'assets',
            'assets',
            'other files',
            'page',
            'delete',
            'refresh CloudFront',
        ]);
    });

    it('never deletes assets, because someone may still have the old page open', async () => {
        const {commands, run} = createRun();
        await release({distributionId: 'D1', publicVersion: answer('new'), run, version: 'new'});
        for (const command of commands.filter(each => each.includes('--delete'))) {
            expect(command).toContain('--exclude assets/*');
            expect(command).toContain('--exclude index.html');
        }
    });

    it('lets browsers keep assets forever, but always ask for a new page', async () => {
        const {commands, run} = createRun();
        await release({distributionId: 'D1', publicVersion: answer('new'), run, version: 'new'});
        for (const command of commands.filter(each => each.includes('build/assets'))) {
            expect(command).toContain('--cache-control public, max-age=31536000, immutable');
        }
        const page = commands.find(each => each.includes('build/index.html'));
        expect(page).toContain('--cache-control no-cache');
    });

    it('does not upload the files that a Mac leaves in folders', async () => {
        const {commands, run} = createRun();
        await release({distributionId: 'D1', publicVersion: answer('new'), run, version: 'new'});
        const uploads = commands.filter(each => each.includes('sync build s3://'));
        expect(uploads).toHaveLength(2);
        for (const command of uploads) {
            expect(command).toContain('--exclude *.DS_Store');
        }
    });

    it('leaves the old page in place when an upload fails', async () => {
        const {commands, run} = createRun('build/assets');
        const options = {distributionId: 'D1', publicVersion: answer('old'), run, version: 'new'};
        await expect(release(options)).rejects.toThrow('It failed.');
        expect(commands).toEqual([]);
    });

    it('waits until the live site has the new version', async () => {
        const {run} = createRun();
        const versions = ['old', null, 'new'];
        const publicVersion = (): Promise<string | null> => Promise.resolve(versions.shift() ?? '');
        await release({distributionId: 'D1', publicVersion, run, version: 'new'});
        expect(versions).toEqual([]);
    });

    it('fails when the live site keeps the old version', async () => {
        const {run} = createRun();
        const options = {distributionId: 'D1', publicVersion: answer('old'), run, version: 'new'};
        await expect(release(options)).rejects.toThrow('has another version');
    });
});

describe('findVersion', () => {
    it('reads the version from the page', () => {
        expect(findVersion('<meta name="version" content="abc123" />')).toBe('abc123');
        expect(findVersion('<meta name="viewport" content="width=device-width" />')).toBeNull();
    });
});

describe('awsEnvironment', () => {
    it("uses the project's own profile on a computer", () => {
        expect(awsEnvironment({})).toMatchObject({AWS_PROFILE: 'tarokka'});
        expect(awsEnvironment({AWS_PROFILE: 'other'})).toMatchObject({AWS_PROFILE: 'other'});
    });

    it('uses no profile on GitHub, where the workflow has already signed in', () => {
        expect(awsEnvironment({GITHUB_ACTIONS: 'true'})).not.toHaveProperty('AWS_PROFILE');
    });
});
