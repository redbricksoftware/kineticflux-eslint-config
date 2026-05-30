import globals from 'globals';

/**
 * Rules every kineticflux preset shares.
 *
 * Requires the `@typescript-eslint` plugin to already be registered — every
 * preset spreads a `typescript-eslint` config (recommended or
 * recommendedTypeChecked) BEFORE applying this rules block.
 *
 * - no-explicit-any: error           → recommendation #1 (enabled everywhere)
 * - no-unused-vars w/ `^_` ignore     → consistent unused-var policy
 */
export const sharedTsRules = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-unused-vars': [
    'error',
    { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
  ],
};

/** Node + Jest ambient globals — used by the lib and nest presets. */
export const nodeJestGlobals = { ...globals.node, ...globals.jest };
