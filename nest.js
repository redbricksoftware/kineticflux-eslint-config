import js from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import tseslint from 'typescript-eslint';
import { sharedTsRules, nodeJestGlobals, unusedImportsConfig, nodePluginConfig, switchExhaustivenessRule, restrictedSyntaxConfig } from './_shared.js';

/**
 * nest — for the NestJS backends (eval-svc, svc, token-svc, sse-gateway).
 *
 * eslint recommended + typescript-eslint recommendedTypeChecked + prettier +
 * Node/Jest globals + ESM `sourceType` + the shared rules.
 *
 * `no-floating-promises` is promoted to `error` (a forgotten await on a
 * tenant/money write is a real bug). The rest of the `no-unsafe-*` family /
 * require-await / unbound-method are left at the `error` they already get from
 * recommendedTypeChecked — no downgrade block.
 *
 * Also bundles:
 *  - unused-imports (auto-fixable dead-import removal)
 *  - n/prefer-node-protocol — the `node:` builtin-prefix convention
 *  - switch-exhaustiveness-check — enum-saturated domain (run status, authType…)
 *  - no-console: error — backends log through KFLogger, never console
 *  - prettier (via eslint-plugin-prettier/recommended) — INTENTIONAL: although
 *    Prettier's docs discourage running it as a lint rule, we keep formatting in
 *    the lint pass so a single `eslint` run gates style for the NestJS services
 *    (no separate prettier step in each consumer's pre-commit). eslint-config-
 *    prettier (bundled by /recommended) disables conflicting stylistic rules.
 *    Revisit if lint-pass time becomes a problem — then move to a standalone
 *    `prettier --check` + keep eslint-config-prettier.
 *
 * NO consistent-type-imports here: `emitDecoratorMetadata` makes it unsafe (it
 * would erase decorator-referenced types and collapse TypeORM/DI metadata). See
 * `typeImportsConfig` in _shared.js.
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
      ecmaVersion: 2022,
      globals: nodeJestGlobals,
      sourceType: 'module',
    },
  },
  {
    rules: {
      ...sharedTsRules,
      ...switchExhaustivenessRule,
      '@typescript-eslint/no-floating-promises': 'error',
      // endOfLine: 'auto' tolerates a consumer's checkout line endings (CRLF on a
      // Windows clone) instead of hard-failing the lint pass on them — git's
      // core.autocrlf owns normalization, not the lint gate.
      'prettier/prettier': ['error', { endOfLine: 'auto' }],
      'no-console': 'error',
    },
  },
  unusedImportsConfig,
  nodePluginConfig,
  restrictedSyntaxConfig,
];
