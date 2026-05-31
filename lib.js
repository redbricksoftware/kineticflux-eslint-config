import base from './base.js';
import { nodeJestGlobals, nodePluginConfig } from './_shared.js';

/**
 * lib — for headless TypeScript libraries (logger, shared-dto).
 *
 * base (incl. unused-imports) + Node/Jest globals + ESM + n/prefer-node-protocol.
 * NOT type-checked (use lib-typechecked for that), and intentionally NO
 * consistent-type-imports — shared-dto's entities/DTOs rely on
 * `emitDecoratorMetadata` (see `typeImportsConfig` in _shared.js for why).
 * Consumers append their own `files`/`ignores` and any package-local boundary
 * rules.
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
  nodePluginConfig,
];
