import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { sharedTsRules, unusedImportsConfig, restrictedSyntaxConfig } from './_shared.js';

/**
 * base — the TypeScript foundation every other preset builds on.
 *
 * eslint recommended + typescript-eslint recommended (NOT type-checked) +
 * the shared rule block + unused-imports. No globals and no `files` scoping:
 * leaf presets (lib / react) and consumers add those.
 */
export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { rules: sharedTsRules },
  unusedImportsConfig,
  restrictedSyntaxConfig,
];
