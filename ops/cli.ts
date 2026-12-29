import readline from 'node:readline/promises';

import {release} from './release.ts';
import {ProblemError, run} from './run.ts';
import {applyChanges, setUp, showPlan} from './setup.ts';

const USAGE = `Usage: pnpm prod <command>

  setup              Set up the hosting in AWS and the releases from GitHub, and release the site.
  plan               Show changes to the hosting.
  apply              Show changes to the hosting, and then make them.
  release <commit>   Release the files in build/. GitHub runs this.`;

async function main(): Promise<void> {
    const [command, argument] = process.argv.slice(2);
    switch (command) {
        case 'apply':
            await applyChanges({confirm, run});
            break;
        case 'plan':
            await showPlan(run);
            break;
        case 'release': {
            const distributionId = process.env.DISTRIBUTION_ID;
            if (!argument || !distributionId) {
                throw new ProblemError(
                    'This needs a commit, and DISTRIBUTION_ID in the environment.',
                );
            }
            await release({distributionId, run, version: argument});
            break;
        }
        case 'setup':
            await setUp({confirm, run});
            break;
        default:
            console.log(USAGE);
            process.exitCode = 1;
    }
}

/** Asks a yes or no question. Anything except "y" or "yes" means no. */
async function confirm(question: string): Promise<boolean> {
    const reader = readline.createInterface({input: process.stdin, output: process.stdout});
    try {
        return /^y(es)?$/i.test((await reader.question(`${question} (y/n) `)).trim());
    } finally {
        reader.close();
    }
}

try {
    await main();
} catch (error) {
    if (!(error instanceof ProblemError)) {
        throw error;
    }
    console.error(error.message);
    process.exitCode = 1;
}
