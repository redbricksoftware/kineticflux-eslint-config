import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { sharedTsRules, unusedImportsConfig, restrictedSyntaxConfig } from './_shared.js';

/**
 * base — the TypeScript foundation the `lib` preset builds on.
 *
 * Only `lib` extends base (via `...base`); `nest`, `react`, and `lib-typechecked`
 * compose the same shared blocks independently from _shared.js. A rule meant for
 * ALL presets therefore belongs in _shared.js (and must be spread into each
 * preset), not added here — adding it here reaches only `lib`.
 *
 * eslint recommended + typescript-eslint recommended (NOT type-checked) +
 * the shared rule block + unused-imports. No globals and no `files` scoping:
 * the `lib` preset and consumers add those.
 */
export default [js.configs.recommended, ...tseslint.configs.recommended, { rules: sharedTsRules }, unusedImportsConfig, restrictedSyntaxConfig];
