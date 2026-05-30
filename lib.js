import base from './base.js';
import { nodeJestGlobals } from './_shared.js';

/**
 * lib — for headless TypeScript libraries (logger, shared-dto).
 *
 * base + Node/Jest globals + ESM. NOT type-checked (use lib-typechecked for
 * that). Consumers append their own `files`/`ignores` and any package-local
 * boundary rules.
 */
export default [
  ...base,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: nodeJestGlobals,
    },
  },
];
