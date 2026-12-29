import js from '@eslint/js';
import {defineConfig} from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
    {
        ignores: ['build/', 'coverage/', 'playwright-report/', 'test-results/'],
    },
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: {allowDefaultProject: ['eslint.config.js', 'infra/*.js']},
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            '@typescript-eslint/consistent-type-imports': [
                'error',
                {fixStyle: 'inline-type-imports'},
            ],
            '@typescript-eslint/no-unused-vars': ['error', {argsIgnorePattern: '^_'}],
            curly: ['error', 'all'],
            eqeqeq: ['error', 'always'],
            'no-nested-ternary': 'error',
            'prefer-const': 'error',
        },
    },
    {
        files: ['**/*.js'],
        ...tseslint.configs.disableTypeChecked,
    },
);
