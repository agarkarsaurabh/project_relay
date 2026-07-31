import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2022,
      },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Strict TypeScript
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/no-non-null-assertion': 'warn',

      // General
      'no-console': 'error', // Forbidden everywhere by default
      'no-debugger': 'error',
      'no-duplicate-imports': 'error',
      eqeqeq: ['error', 'always'],
    },
  },
  // Test files are not part of the single src-only tsconfig, so they cannot be
  // resolved by the project service (and the '**' globs allowed there would
  // break allowDefaultProject). Disable project service for tests only —
  // they are still linted, just without type-aware rules. Source keeps
  // type-aware linting via the block above.
  {
    files: ['tests/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: false,
      },
    },
  },
  // Allow console in main process code only (logger, services, entry point)
  {
    files: ['src/main/**/*.ts'],
    rules: {
      'no-console': 'off', // Main process uses console for logger output
    },
  },
  {
    ignores: [
      'dist/**',
      'dist-electron/**',
      'node_modules/**',
      'out/**',
      '*.config.js',
      '*.config.ts',
      'coverage/**',
      'pnpm-lock.yaml',
    ],
  },
);
