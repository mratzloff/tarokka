import {beforeEach, describe, expect, it, vi} from 'vitest';

import type {Run} from './run.ts';
import {setUp} from './setup.ts';

/** Stands in for AWS, GitHub, git, and OpenTofu. */
class FakeWorld {
    /** Commands that change something, and questions, in order. */
    readonly events: string[] = [];

    /** Answers for commands that start with a text. An error makes the command fail. */
    readonly answers = new Map<string, Error | string>([
        ['aws cloudfront list-distributions', '["D1"]'],
        ['aws s3api list-buckets', '["tarokka.com"]'],
        ['aws sts get-caller-identity', '{"Account": "123456789012"}'],
        ['git rev-parse', 'abc\n'],
        ['tofu -chdir=infra output -json distribution_id', '"D1"'],
        ['tofu -chdir=infra output -json github_role_arn', '"arn:role"'],
        ['tofu -chdir=infra show', '{"resource_changes": [{"change": {"actions": ["create"]}}]}'],
    ]);

    readonly confirm = (): Promise<boolean> => {
        this.events.push('question');
        return Promise.resolve(this.agrees);
    };

    agrees = true;

    readonly run: Run = (program, args) => {
        const command = [program, ...args].join(' ');
        const change = CHANGES.find(([text]) => command.includes(text));
        if (change && this.events.at(-1) !== change[1]) {
            this.events.push(change[1]);
        }
        const answer = [...this.answers].find(([text]) => command.startsWith(text))?.[1] ?? '';
        if (answer instanceof Error) {
            return Promise.reject(answer);
        }
        return Promise.resolve(answer);
    };

    setUp(): Promise<void> {
        return setUp({
            confirm: this.confirm,
            publicVersion: () => Promise.resolve('abc'),
            run: this.run,
        });
    }
}

const CHANGES = [
    ['create-bucket', 'make the state bucket'],
    ['-target=aws_s3_bucket_versioning.site', 'keep old files'],
    ['apply', 'change AWS'],
    ['pnpm build', 'build'],
    ['aws s3 ', 'upload'],
    ['gh variable set', 'turn on releases'],
] as const;

describe('setup', () => {
    let world: FakeWorld;

    beforeEach(() => {
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        world = new FakeWorld();
    });

    it('asks one question, and releases the new site before it adds the security headers', async () => {
        await world.setUp();
        expect(world.events).toEqual([
            'make the state bucket',
            'question',
            'keep old files',
            'build',
            'upload',
            'change AWS',
            'turn on releases',
        ]);
    });

    it('changes nothing on the site after a "no"', async () => {
        world.agrees = false;
        await world.setUp();
        expect(world.events).toEqual(['make the state bucket', 'question']);
    });

    it('can run again when everything is ready', async () => {
        world.answers.set(
            'aws s3api list-buckets',
            '["tarokka.com", "tarokka-state-123456789012"]',
        );
        world.answers.set('tofu -chdir=infra show', '{"resource_changes": []}');
        await world.setUp();
        expect(world.events).not.toContain('question');
        expect(world.events).not.toContain('make the state bucket');
        expect(world.events.at(-1)).toBe('turn on releases');
    });

    it.each([
        ['gh auth status', new Error('no'), 'Sign in to GitHub first.'],
        ['aws sts get-caller-identity', new Error('no'), 'Run: aws login --profile tarokka'],
        ['aws s3api head-bucket', new Error('no'), 'does not have the site tarokka.com'],
        ['git status', ' M src/data.json\n', 'Commit and push your changes first'],
        ['git rev-parse origin/main', 'def\n', 'not the newest commit of main on GitHub'],
    ])(
        'stops before it changes anything if "%s" shows a problem',
        async (command, answer, text) => {
            world.answers.delete('git rev-parse');
            world.answers.set(command, answer);
            world.answers.set('git rev-parse', 'abc\n');
            await expect(world.setUp()).rejects.toThrow(text);
            expect(world.events).toEqual([]);
        },
    );
});
