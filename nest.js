import js from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { sharedTsRules } from './_shared.js';

/**
 * nest — for the NestJS backends (eval-svc, svc, token-svc, sse-gateway).
 *
 * eslint recommended + typescript-eslint recommendedTypeChecked + prettier +
 * Node/Jest globals + ESM `sourceType` (#4) + the shared rules.
 *
 * Recommendation #5: `no-floating-promises` is promoted to `error` (a forgotten
 * await on a tenant/money write is a real bug). The rest of the `no-unsafe-*`
 * family / require-await / unbound-method are left at the `error` they already
 * get from recommendedTypeChecked — no downgrade block.
 *
 * The CONSUMER must supply the project service:
 *   languageOptions: {
 *     parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
 *   }
 */
export default [
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.jest },
      sourceType: 'module',
    },
  },
  {
    rules: {
      ...sharedTsRules,
      '@typescript-eslint/no-floating-promises': 'error',
      'prettier/prettier': ['error', { endOfLine: 'auto' }],
    },
  },
];
