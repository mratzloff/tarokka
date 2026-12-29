import {spawn} from 'node:child_process';
import path from 'node:path';

export const DOMAIN = 'tarokka.com';

/** The AWS profile that this project uses on your computer, unless AWS_PROFILE has another one. */
export const PROFILE = 'tarokka';

export const REGION = 'us-west-2';

export const REPOSITORY_FOLDER = path.resolve(import.meta.dirname, '..');

/** A problem to tell the person about, without a stack trace. */
export class ProblemError extends Error {}

export interface RunOptions {
    /** Variables to add to the environment. */
    readonly environment?: Readonly<Record<string, string>>;
    /** Shows the program's output instead of returning it. */
    readonly showOutput?: boolean;
}

/** Runs a program in the repository's folder and returns its output. Throws an error if it fails. */
export type Run = (
    program: string,
    args: readonly string[],
    options?: RunOptions,
) => Promise<string>;

export const run: Run = (program, args, options = {}) => {
    return new Promise((resolve, reject) => {
        const child = spawn(program, args, {
            cwd: REPOSITORY_FOLDER,
            env: {...awsEnvironment(process.env), ...options.environment},
            stdio: options.showOutput ? 'inherit' : ['ignore', 'pipe', 'pipe'],
        });
        let output = '';
        let errors = '';
        child.stdout?.on('data', (data: Buffer) => {
            output += data.toString();
        });
        child.stderr?.on('data', (data: Buffer) => {
            errors += data.toString();
        });
        child.on('error', (error: NodeJS.ErrnoException) => {
            if (error.code === 'ENOENT') {
                const hint = INSTALL_HINTS[program] ?? '';
                reject(new ProblemError(`${program} is not installed. ${hint}`.trim()));
            } else {
                reject(error);
            }
        });
        child.on('close', code => {
            if (code === 0) {
                resolve(output);
            } else {
                const command = [program, ...args.slice(0, 2)].join(' ');
                reject(new ProblemError(`"${command}" failed.\n${errors.trim()}`.trim()));
            }
        });
    });
};

/**
 * Chooses the AWS profile and region. On GitHub there is no profile, because the workflow has already
 * signed in to a role.
 */
export function awsEnvironment(environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    const result: NodeJS.ProcessEnv = {...environment, AWS_PAGER: '', AWS_REGION: REGION};
    if (!environment.GITHUB_ACTIONS) {
        result.AWS_PROFILE = environment.AWS_PROFILE || PROFILE;
    }
    return result;
}

/** How to install each program. */
const INSTALL_HINTS: Readonly<Record<string, string>> = {
    aws: 'Install it with https://awscli.amazonaws.com/AWSCLIV2.pkg',
    gh: 'Run: brew install gh',
    tofu: 'Run: brew install opentofu',
};
