import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import {
  sharedTsRules,
  nodeJestGlobals,
  unusedImportsConfig,
  nodePluginConfig,
  switchExhaustivenessRule,
  restrictedSyntaxConfig,
} from './_shared.js';

/**
 * lib-typechecked — type-checked variant of `lib` for the runner engine,
 * whose async executor benefits from `no-floating-promises` and the
 * `no-unsafe-*` family (all `error` via recommendedTypeChecked).
 *
 * Adds n/prefer-node-protocol and, being type-checked,
 * `switch-exhaustiveness-check`. No consistent-type-imports (see
 * `typeImportsConfig` for the decorator-metadata reason).
 *
 * The CONSUMER must supply the project service, because tsconfigRootDir has to
 * resolve against the consumer's own directory:
 *
 *   languageOptions: {
 *     parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
 *   }
 */
export default [
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  { rules: sharedTsRules },
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: nodeJestGlobals,
    },
  },
  unusedImportsConfig,
  nodePluginConfig,
  { rules: switchExhaustivenessRule },
  restrictedSyntaxConfig,
];
