import react from '@vitejs/plugin-react';
import {imagetools} from 'vite-imagetools';
import {defineConfig} from 'vitest/config';

import {cloudFront} from './test/cloudfront.ts';

// The release sets this to the commit, so that it can check which version the live site has.
process.env.VITE_VERSION ??= 'development';

export default defineConfig({
    build: {
        // Keep even the smallest images as files, because the security headers forbid `data:`.
        assetsInlineLimit: 0,
        outDir: 'build',
        sourcemap: true,
    },
    // The browser tests use their own folder, so that they can run at the same time as `pnpm start`.
    cacheDir: process.env.CACHE_FOLDER ?? 'node_modules/.vite',
    plugins: [react(), imagetools(), cloudFront()],
    test: {
        coverage: {
            include: ['infra/*.js', 'ops/**/*.ts', 'src/**/*.{ts,tsx}'],
        },
        projects: [
            {
                extends: true,
                test: {
                    environment: 'jsdom',
                    include: ['src/**/*.test.{ts,tsx}'],
                    name: 'app',
                    setupFiles: ['test/setup.ts'],
                },
            },
            {
                test: {
                    include: ['{infra,ops}/**/*.test.ts'],
                    name: 'ops',
                },
            },
        ],
    },
});
