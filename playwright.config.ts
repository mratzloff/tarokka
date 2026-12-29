import {defineConfig, devices} from '@playwright/test';

const DEVELOPMENT_PORT = 4181;
const DEVELOPMENT_TESTS = 'development.spec.ts';
const PORT = 4180;

/**
 * Tests the finished site in three browsers. `pnpm preview` answers like CloudFront does. A few more
 * tests check that `pnpm start` works too.
 */
export default defineConfig({
    forbidOnly: !!process.env.CI,
    fullyParallel: true,
    projects: [
        {name: 'chromium', testIgnore: DEVELOPMENT_TESTS, use: devices['Desktop Chrome']},
        {
            name: 'development',
            testMatch: DEVELOPMENT_TESTS,
            use: {
                ...devices['Desktop Chrome'],
                baseURL: `http://localhost:${DEVELOPMENT_PORT}`,
            },
        },
        {name: 'firefox', testIgnore: DEVELOPMENT_TESTS, use: devices['Desktop Firefox']},
        {name: 'webkit', testIgnore: DEVELOPMENT_TESTS, use: devices['Desktop Safari']},
    ],
    reporter: process.env.CI ? [['github'], ['list']] : 'list',
    testDir: 'e2e',
    use: {
        baseURL: `http://localhost:${PORT}`,
        trace: 'retain-on-failure',
    },
    webServer: [
        {
            command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
            reuseExistingServer: false,
            url: `http://localhost:${PORT}`,
        },
        {
            command: `pnpm start --port ${DEVELOPMENT_PORT} --strictPort`,
            env: {CACHE_FOLDER: 'node_modules/.vite-e2e'},
            reuseExistingServer: false,
            url: `http://localhost:${DEVELOPMENT_PORT}`,
        },
    ],
});
