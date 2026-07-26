import globals from 'globals';
import nodePlugin from 'eslint-plugin-n';
import unusedImports from 'eslint-plugin-unused-imports';

/**
 * Rules every kineticflux preset shares.
 *
 * Requires the `@typescript-eslint` plugin to already be registered — every
 * preset spreads a `typescript-eslint` config (recommended or
 * recommendedTypeChecked) BEFORE applying this rules block.
 *
 * - no-explicit-any: error           → recommendation #1 (enabled everywhere)
 * - no-unused-vars: OFF here          → delegated to eslint-plugin-unused-imports
 *   (see `unusedImportsConfig`) so `eslint --fix` can auto-strip dead imports,
 *   which the @typescript-eslint rule cannot. Turning it off avoids duplicate
 *   reports on the same unused binding.
 */
export const sharedTsRules = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-unused-vars': 'off',
};

/**
 * unused-imports — auto-fixable dead-import removal + the unused-var policy.
 *
 * Spread into EVERY preset. Replaces `@typescript-eslint/no-unused-vars` (set
 * to `off` in `sharedTsRules`): `no-unused-imports` is fixable (strips the dead
 * import on `--fix`), and `no-unused-vars` re-creates the `^_` ignore policy we
 * would otherwise lose by disabling the TS rule.
 */
export const unusedImportsConfig = {
  plugins: { 'unused-imports': unusedImports },
  rules: {
    'unused-imports/no-unused-imports': 'error',
    'unused-imports/no-unused-vars': [
      'error',
      {
        vars: 'all',
        varsIgnorePattern: '^_',
        args: 'after-used',
        argsIgnorePattern: '^_',
        caughtErrors: 'all',
        caughtErrorsIgnorePattern: '^_',
      },
    ],
  },
};

/*
 * import-x (no-cycle / extensions) was evaluated and deliberately NOT adopted
 * (2026-05-31):
 *
 *  - `import-x/extensions`: incompatible with our NodeNext `.js`-specifier →
 *    `.ts`-file convention. It resolves `./foo.js` to the real `foo.ts` and
 *    then demands the import literally say `.ts` ("Missing file extension
 *    'ts'…") — i.e. it flags EVERY correct relative import. A missing extension
 *    is already a hard `tsc` error under `moduleResolution: nodenext`, so the
 *    compiler (not ESLint) is the real guard for that boot crash.
 *  - `import-x/no-cycle`: verified (real CLI + real config) to NOT detect even a
 *    textbook two-file cycle on eslint 10 / import-x 4.16 with our import style,
 *    so it would be false confidence at a heavy graph-build cost. Use a
 *    purpose-built circular-dep checker (`madge --circular`, `dpdm`) in CI
 *    instead if/when we want that guard.
 */

/**
 * eslint-plugin-n — Node-platform rules for the Node/ESM packages.
 *
 * Only `prefer-node-protocol` today: the ESM migration standardized on the
 * `node:` builtin prefix (`node:fs`, not `fs`); this enforces it. Auto-fixable.
 *
 * Bumped `^17` -> `^18` (2026-07-26): verified by diffing the installed 17.24.0
 * vs 18.2.2 tarballs — `lib/rules/prefer-node-protocol.js` is byte-identical
 * logic (only the package's own CJS->ESM conversion changed, same as this
 * workspace's own ESM migration); the full `lib/rules/` file list is unchanged
 * (no rule renames/removals). `ts-declaration-location` moved from a regular
 * dependency to an OPTIONAL peerDependency in v18 (`peerDependenciesMeta:
 * {optional:true}`) — it was already a transitive dep in v17, so this is a
 * packaging reclassification, not a new heavy dependency. Empirically
 * A/B-verified via a side-by-side eslint-plugin-n@17.24.0 vs @18.2.2 install
 * against 10 real files from runner/svc plus a fixture exercising all 5 AST
 * shapes the rule visits
 * (import/export/dynamic-import/require, bare + `node:`-prefixed): identical
 * output on both versions. See `scripts/fixtures/sample-node-protocol-negative.ts`
 * for the regression-guard fixture. Re-check the NEXT major quarterly, as we do
 * for the react laggards.
 */
export const nodePluginConfig = {
  plugins: { n: nodePlugin },
  rules: {
    'n/prefer-node-protocol': 'error',
  },
};

/**
 * type-imports — standardize `import type` for type-only imports. Auto-fixable.
 *
 * REACT-ONLY by design. With `emitDecoratorMetadata` (shared-dto entities/DTOs
 * and every NestJS controller/service/injected dependency) this rule is unsafe:
 * it would convert a type that is referenced only in a decorated position into
 * `import type`, which TypeScript fully elides — the emitted `design:type`
 * metadata collapses to `Object` and TypeORM / class-validator / Nest DI break
 * at runtime. So it is included ONLY in the `react` preset — deliberately excluded
 * from every other preset (base / nest / lib / lib-typechecked).
 *
 * In web it is a clean win: keeping type-only imports from pulling heavy runtime
 * graphs is exactly what prevents the shared-dto root-barrel browser crash and
 * the googleapis-umbrella bloat. `consistent-type-imports` needs no type info,
 * so it works in the non-type-checked `react` preset.
 */
export const typeImportsConfig = {
  rules: {
    '@typescript-eslint/consistent-type-imports': 'error',
    '@typescript-eslint/no-import-type-side-effects': 'error',
  },
};

/**
 * switch-exhaustiveness — catch the "added an enum value, forgot a switch arm"
 * bug. This domain is enum-saturated (run status, connector authType,
 * component/trigger kind). TYPE-CHECKED presets only — it needs type info, so it
 * ships in `nest` and `lib-typechecked`, not the others.
 *
 * `considerDefaultExhaustiveForUnions: true` is the load-bearing option. With the
 * default (`false`) a `default:` clause does NOT count as covering the remaining
 * members, so the rule fires on every INTENTIONAL partial switch — measured
 * 2026-05-31 at 12 hits in svc and 119 in runner, of which exactly ONE was a
 * real bug (a default-less `InputTypeENUM` switch); the other 130 were
 * deliberate partials carrying a meaningful `default` (116 of them one
 * /add-connector codegen template). With `true`, a switch that has a `default`
 * is trusted and the rule fires ONLY on default-less switches missing members —
 * i.e. exactly the genuine exhaustiveness bug, matching this codebase's
 * convention (exhaustive switches omit `default`; catch-all switches carry one).
 * Verified: `true` still flags the default-less enum gap, silences defaulted
 * enum/union partials.
 */
export const switchExhaustivenessRule = {
  '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
};

/**
 * restricted-syntax — preventive ESM-import guards.
 *
 * Present in EVERY preset (base/nest/react/lib/lib-typechecked) — note that
 * `nest`, `react`, and `lib-typechecked` do NOT extend `base`, so this block is
 * spread directly into those three (and into base itself). `lib` is the only
 * preset that extends `base` (via `...base`), so it inherits the guard that way
 * rather than including it directly.
 *
 * `ipaddr.js` guard: the package attaches its exports at runtime
 * (`module.exports = obj; obj.parse = ...`). Under native ESM, cjs-module-lexer
 * statically analyzes the module and can only see the `default` export — the
 * runtime-attached `parse`/`process`/etc. are invisible, so a namespace import
 * (`import * as ipaddr`) or a named import (`import { parse }`) resolves to
 * `undefined` at runtime and crashes (this was the G5 finding: `ipaddr.parse`
 * undefined under ESM took out the egress IP allowlist). Use the default import
 * — `import ipaddr from 'ipaddr.js'` — which is the only shape ESM exposes.
 *
 * `no-restricted-imports` cannot express "ban namespace/named but keep default",
 * so this uses `no-restricted-syntax` with AST selectors instead.
 */

/**
 * ipaddr.js ESM-safety selectors. Exported on their own so a consumer that needs
 * its OWN `no-restricted-syntax` block can spread these back in.
 *
 * Flat config REPLACES a rule's entire option array — it does NOT merge. A
 * consumer that sets `no-restricted-syntax` (e.g. a uuid/orgId guard) without
 * re-including these silently drops the ipaddr guard (re-opening the G5 bug:
 * `ipaddr.parse` undefined under native ESM). See README § "Consumer hazard".
 */
export const ipaddrRestrictedSyntaxSelectors = [
  {
    // `[importKind!='type']` exempts type-only imports (`import type * as ipaddr`)
    // — they are fully erased at compile time, so they cannot hit the runtime G5
    // hazard. This mirrors the jsonwebtoken selectors below; without it the ipaddr
    // guards falsely flagged harmless type-only imports (ESLINT-TEST-005).
    selector: "ImportDeclaration[source.value='ipaddr.js'][importKind!='type'] > ImportNamespaceSpecifier",
    message:
      "Do not use `import * as ipaddr from 'ipaddr.js'`. ipaddr.js attaches its exports at runtime, so cjs-module-lexer only exposes `default` under native ESM — a namespace import is `undefined` at runtime. Use `import ipaddr from 'ipaddr.js'` instead.",
  },
  {
    selector: "ImportDeclaration[source.value='ipaddr.js'][importKind!='type'] > ImportSpecifier[importKind!='type']",
    message:
      "Do not use named imports from 'ipaddr.js' (e.g. `import { parse } from 'ipaddr.js'`). ipaddr.js attaches its exports at runtime, so cjs-module-lexer only exposes `default` under native ESM — named imports are `undefined` at runtime. Use `import ipaddr from 'ipaddr.js'` instead.",
  },
];

/**
 * jsonwebtoken ESM-safety selectors. Different package, same hazard class as
 * ipaddr.js (G5). jsonwebtoken's entry is `module.exports = { sign, verify,
 * decode, ... }` — an object literal whose values are `require()` re-exports.
 * cjs-module-lexer only resolves part of it under native ESM: a namespace import
 * (`import * as jwt`) surfaces `decode` + `default` but leaves `jwt.sign`/
 * `jwt.verify` as `undefined`, and a named import (`import { sign }`) fails to
 * resolve. The result is `TypeError: jwt.sign is not a function` at runtime
 * (hit twice: token-svc BillingExportCron + svc verifyAccessToken). Jest's ESM
 * interop shim copies props, so unit tests do NOT catch it — this lint rule is
 * the real guard. Use the default import `import jwt from 'jsonwebtoken'` (sign/
 * verify/decode all hang off the default) and `import type { JwtPayload }` for
 * types — type-only imports are erased so they're exempt below.
 */
export const jsonwebtokenRestrictedSyntaxSelectors = [
  {
    selector: "ImportDeclaration[source.value='jsonwebtoken'][importKind!='type'] > ImportNamespaceSpecifier",
    message:
      "Do not use `import * as jwt from 'jsonwebtoken'`. Under native ESM cjs-module-lexer leaves `jwt.sign`/`jwt.verify` `undefined` (TypeError: jwt.sign is not a function). Use the default import — `import jwt from 'jsonwebtoken'` — plus `import type { JwtPayload } from 'jsonwebtoken'` for types.",
  },
  {
    selector: "ImportDeclaration[source.value='jsonwebtoken'][importKind!='type'] > ImportSpecifier[importKind!='type']",
    message:
      "Do not use value named imports from 'jsonwebtoken' (e.g. `import { sign } from 'jsonwebtoken'`). cjs-module-lexer does not surface `sign`/`verify` under native ESM. Use the default import — `import jwt from 'jsonwebtoken'`. Type-only imports (`import type { JwtPayload }`) are fine.",
  },
];

/**
 * All ESM/CJS-interop import guards, combined. A consumer with its OWN
 * `no-restricted-syntax` block must spread THIS array (not just the ipaddr
 * subset) so every guard survives the flat-config rule replacement — see the
 * "Consumer hazard" note above.
 */
export const esmCjsInteropRestrictedSyntaxSelectors = [...ipaddrRestrictedSyntaxSelectors, ...jsonwebtokenRestrictedSyntaxSelectors];

export const restrictedSyntaxConfig = {
  rules: {
    'no-restricted-syntax': ['error', ...esmCjsInteropRestrictedSyntaxSelectors],
  },
};

/** Node + Jest ambient globals — used by the lib, lib-typechecked and nest presets. */
export const nodeJestGlobals = { ...globals.node, ...globals.jest };
