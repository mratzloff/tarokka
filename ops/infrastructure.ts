import {mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {REGION, type Run} from './run.ts';

/** Runs OpenTofu on `infra/`. */
export class Infrastructure {
    /** Prepares OpenTofu, and the bucket for its state: its record of what it made. */
    static async open(run: Run, accountId: string): Promise<Infrastructure> {
        const bucket = `tarokka-state-${accountId}`;
        await createStateBucket(run, bucket);
        const infrastructure = new Infrastructure(run, accountId);
        await infrastructure.tofu(['init', '-input=false', `-backend-config=bucket=${bucket}`]);
        return infrastructure;
    }

    private constructor(run: Run, accountId: string) {
        this.accountId = accountId;
        this.run = run;
    }

    /** Makes all changes without asking. Show them with `showChanges`, and ask, before this. */
    async apply(): Promise<void> {
        await this.tofu(['apply', '-auto-approve', '-input=false'], true);
    }

    /** Makes only one part, and what it needs, without asking. */
    async applyOnly(resource: string): Promise<void> {
        await this.tofu(['apply', '-auto-approve', '-input=false', `-target=${resource}`]);
    }

    async output(name: string): Promise<string> {
        return JSON.parse(await this.tofu(['output', '-json', name])) as string;
    }

    /** Shows what would change, and returns whether there is anything to change. */
    async showChanges(): Promise<boolean> {
        const folder = await mkdtemp(path.join(os.tmpdir(), 'tarokka-'));
        try {
            const file = path.join(folder, 'plan');
            await this.tofu(['plan', '-input=false', `-out=${file}`], true);
            const {resource_changes: changes = []} = JSON.parse(
                await this.tofu(['show', '-json', file]),
            ) as {resource_changes?: {change: {actions: string[]; importing?: object}}[]};
            return changes.some(
                ({change}) =>
                    change.importing !== undefined ||
                    change.actions.some(action => action !== 'no-op' && action !== 'read'),
            );
        } finally {
            await rm(folder, {force: true, recursive: true});
        }
    }

    private readonly accountId: string;

    private readonly run: Run;

    private tofu(args: readonly string[], showOutput = false): Promise<string> {
        return this.run('tofu', ['-chdir=infra', ...args], {
            environment: {TF_VAR_account_id: this.accountId},
            showOutput,
        });
    }
}

/** Makes a private bucket that keeps every version, unless it already exists. */
async function createStateBucket(run: Run, bucket: string): Promise<void> {
    const names = await run('aws', ['s3api', 'list-buckets', '--query', 'Buckets[].Name']);
    if (!(JSON.parse(names) as string[]).includes(bucket)) {
        const location = `LocationConstraint=${REGION}`;
        const args = ['--bucket', bucket, '--create-bucket-configuration', location];
        await run('aws', ['s3api', 'create-bucket', ...args]);
    }
    await run('aws', [
        's3api',
        'put-public-access-block',
        '--bucket',
        bucket,
        '--public-access-block-configuration',
        'BlockPublicAcls=true,BlockPublicPolicy=true,IgnorePublicAcls=true,RestrictPublicBuckets=true',
    ]);
    await run('aws', [
        's3api',
        'put-bucket-versioning',
        '--bucket',
        bucket,
        '--versioning-configuration',
        'Status=Enabled',
    ]);
}
