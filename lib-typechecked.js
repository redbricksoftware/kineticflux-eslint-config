import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { sharedTsRules, nodeJestGlobals } from './_shared.js';

/**
 * lib-typechecked — type-checked variant of `lib` for the runner engine,
 * whose async executor benefits from `no-floating-promises` and the
 * `no-unsafe-*` family (all `error` via recommendedTypeChecked).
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
];
