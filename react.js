import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { sharedTsRules, unusedImportsConfig, typeImportsConfig, restrictedSyntaxConfig } from './_shared.js';

/**
 * react — for the React frontends (web, eval-svc-ui, token-svc-ui).
 *
 * eslint recommended + typescript-eslint recommended (NOT type-checked) +
 * react-hooks (flat recommended) + react-refresh (vite) + browser globals +
 * JSX + the shared rules + unused-imports + consistent-type-imports.
 *
 * `consistent-type-imports` + `no-import-type-side-effects` (typeImportsConfig)
 * are REACT-ONLY: they keep type-only imports from pulling heavy runtime graphs
 * (the shared-dto root-barrel browser crash, the googleapis-umbrella bloat) and
 * are safe here because web has no `emitDecoratorMetadata`. They are excluded
 * from nest/lib for that exact reason — see _shared.js.
 *
 * DEFERRED (recommendation #10): `eslint-plugin-react` and
 * `eslint-plugin-jsx-a11y` are NOT included — neither supports eslint 10 yet
 * (react@7.37.5 peers ^9.7, jsx-a11y@6.10.2 peers ^9). react-hooks@7 and
 * react-refresh@0.5 DO support eslint 10, so they ship here today. Revisit
 * when the two laggard plugins publish eslint-10-compatible peers.
 *
 * Consumers append package-local blocks: i18next sweeps, import boundaries,
 * test-only Node globals, and any react-refresh export exceptions for barrels.
 */
export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite,
  {
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  { rules: sharedTsRules },
  unusedImportsConfig,
  typeImportsConfig,
  restrictedSyntaxConfig,
];
