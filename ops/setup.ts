import {Infrastructure} from './infrastructure.ts';
import {release, type ReleaseOptions} from './release.ts';
import {DOMAIN, PROFILE, ProblemError, type Run} from './run.ts';

export interface SetupOptions extends Pick<ReleaseOptions, 'publicVersion'> {
    /** Asks a yes or no question. */
    readonly confirm: (question: string) => Promise<boolean>;
    readonly run: Run;
}

/**
 * Puts the hosting of the site under the control of OpenTofu, and turns on releases from GitHub. It asks
 * one question, and then runs by itself. It is safe to run again after a problem.
 */
export async function setUp({confirm, publicVersion, run}: SetupOptions): Promise<void> {
    const accountId = await checkAccounts(run);
    const version = await checkRepository(run);

    const infrastructure = await Infrastructure.open(run, accountId);
    if (await infrastructure.showChanges()) {
        if (!(await confirm(`\nMake these changes in AWS, and release ${version}?`))) {
            console.log('Nothing has changed. To continue, run: pnpm prod setup');
            return;
        }
        console.log('\nThere are no more questions. This takes about 10 minutes.');
    }

    // From here on, the bucket keeps what a release replaces or deletes for 30 days.
    await infrastructure.applyOnly('aws_s3_bucket_versioning.site');

    // Release before the other changes, because the site from 2020 does not work with the new security
    // headers.
    console.log('\nBuilding the site.');
    await run('pnpm', ['install', '--frozen-lockfile']);
    await run('pnpm', ['build'], {environment: {VITE_VERSION: version}});
    const distributionId = await findDistribution(run);
    await release({distributionId, publicVersion, run, version});

    await infrastructure.apply();

    await setVariable(run, 'AWS_ROLE_ARN', await infrastructure.output('github_role_arn'));
    await setVariable(run, 'DISTRIBUTION_ID', await infrastructure.output('distribution_id'));
    console.log(`\nReady. From now on, each push to main tests and releases ${DOMAIN}.`);
}

/** Shows what would change in AWS. */
export async function showPlan(run: Run): Promise<void> {
    await (await Infrastructure.open(run, await checkAccounts(run))).showChanges();
}

/** Shows what would change in AWS, asks, and then makes the changes. */
export async function applyChanges({confirm, run}: SetupOptions): Promise<void> {
    const infrastructure = await Infrastructure.open(run, await checkAccounts(run));
    if (!(await infrastructure.showChanges())) {
        return;
    }
    if (await confirm('\nMake these changes in AWS?')) {
        await infrastructure.apply();
    }
}

/** Throws an error unless the person is signed in to GitHub, and to the right AWS account. */
async function checkAccounts(run: Run): Promise<string> {
    try {
        await run('gh', ['auth', 'status']);
    } catch (error) {
        throw new ProblemError(`Sign in to GitHub first. Run: gh auth login\n\n${String(error)}`);
    }

    let accountId: string;
    try {
        const identity = await run('aws', ['sts', 'get-caller-identity', '--output', 'json']);
        ({Account: accountId} = JSON.parse(identity) as {Account: string});
    } catch (error) {
        const command = `aws login --profile ${PROFILE}`;
        throw new ProblemError(`Sign in to AWS first. Run: ${command}\n\n${String(error)}`);
    }

    try {
        const owner = ['--bucket', DOMAIN, '--expected-bucket-owner', accountId];
        await run('aws', ['s3api', 'head-bucket', ...owner]);
    } catch {
        throw new ProblemError(`The AWS account ${accountId} does not have the site ${DOMAIN}.`);
    }
    return accountId;
}

/** Returns the current commit. Throws an error if GitHub does not have exactly the same files. */
async function checkRepository(run: Run): Promise<string> {
    if ((await run('git', ['status', '--porcelain'])).trim()) {
        throw new ProblemError('Commit and push your changes first, because this releases them.');
    }
    await run('git', ['fetch', 'origin', 'main']);
    const commit = (await run('git', ['rev-parse', 'HEAD'])).trim();
    if (commit !== (await run('git', ['rev-parse', 'origin/main'])).trim()) {
        throw new ProblemError('This is not the newest commit of main on GitHub. Push or pull.');
    }
    return commit;
}

async function findDistribution(run: Run): Promise<string> {
    const query = `DistributionList.Items[?Aliases.Items && contains(Aliases.Items, '${DOMAIN}')].Id`;
    const args = ['cloudfront', 'list-distributions', '--query', query, '--output', 'json'];
    const [id] = JSON.parse(await run('aws', args)) as string[];
    if (!id) {
        throw new ProblemError(`CloudFront has no distribution for ${DOMAIN}.`);
    }
    return id;
}

/** Saves a setting that the workflow reads. Neither is secret. */
async function setVariable(run: Run, name: string, value: string): Promise<void> {
    await run('gh', ['variable', 'set', name, '--body', value]);
}
