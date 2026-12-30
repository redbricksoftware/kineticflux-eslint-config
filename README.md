<h1 align="center">@kineticflux/eslint-config</h1>

<p align="center">
  Shared ESLint flat-config presets for the Kinetic Flux workspace.
</p>

<p align="center">
  <a href="https://github.com/redbricksoftware/kineticflux-eslint-config/blob/main/package.json"><img src="https://img.shields.io/github/package-json/v/redbricksoftware/kineticflux-eslint-config?color=0ea5e9&label=version" alt="Version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e" alt="License: MIT" /></a>
  <a href="https://github.com/redbricksoftware/kineticflux-eslint-config/actions/workflows/ci.yml"><img src="https://github.com/redbricksoftware/kineticflux-eslint-config/actions/workflows/ci.yml/badge.svg?branch=main" alt="Build Status" /></a>
  <a href="https://github.com/sponsors/redbricksoftware"><img src="https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white" alt="Sponsor RedBrick Software" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/ESLint-10-4B32C3?logo=eslint&logoColor=white" alt="ESLint 10" />
  <img src="https://img.shields.io/badge/typescript--eslint-8-3178C6?logo=typescript&logoColor=white" alt="typescript-eslint 8" />
  <img src="https://img.shields.io/badge/build%20step-none-10b981" alt="No build step" />
</p>

<p align="center">
  <a href="#presets">Presets</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#conventions">Conventions</a> ·
  <a href="#license">License</a>
</p>

Shared ESLint **flat-config** presets for the kineticflux workspace. Plain JS,
no build step. Consumed via GitHub URL (never `file:` — a symlinked config resolves
plugins against the wrong `node_modules`):

```jsonc
// consumer package.json
"devDependencies": {
  "@kineticflux/eslint-config": "github:redbricksoftware/kineticflux-eslint-config"
}
```

After a remote push, refresh npm's sticky GitHub cache in each consumer:

```bash
npm update @kineticflux/eslint-config
```

## Presets

| Preset              | For                                   | Bakes in                                                                                                                                                                     |
| ------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `./base`            | (foundation)                          | eslint recommended + tseslint recommended + `no-explicit-any: error` + unused-imports                                                                                        |
| `./lib`             | logger, shared-dto                    | base + Node/Jest globals + ESM + `n/prefer-node-protocol`                                                                                                                    |
| `./lib-typechecked` | runner                                | like `lib` but `recommendedTypeChecked` (catches floating promises) + `switch-exhaustiveness-check`                                                                          |
| `./nest`            | eval-svc, svc, token-svc, sse-gateway | recommendedTypeChecked + prettier + `no-floating-promises: error` + Node/Jest globals + ESM + `n/prefer-node-protocol` + `switch-exhaustiveness-check` + `no-console: error` |
| `./react`           | web, eval-svc-ui, token-svc-ui        | recommended + react-hooks + react-refresh + browser globals + JSX + `consistent-type-imports` + `no-import-type-side-effects`                                                |

### Shared rules (added 2026-05-31)

- **unused-imports** (all presets): `unused-imports/no-unused-imports` (auto-fixable
  dead-import removal — the `@typescript-eslint/no-unused-vars` rule it replaces
  could only report, not strip) + `unused-imports/no-unused-vars` carrying the
  `^_` ignore policy. `@typescript-eslint/no-unused-vars` is set to `off` to
  avoid duplicate reports.
- **`n/prefer-node-protocol`** (Node presets — `lib`, `lib-typechecked`, `nest`):
  enforces the `node:` builtin prefix the ESM migration standardized on.
- **`@typescript-eslint/switch-exhaustiveness-check`** (type-checked presets —
  `lib-typechecked`, `nest`): guards the enum-saturated domain (run status,
  connector authType, component/trigger kind). Configured with
  `considerDefaultExhaustiveForUnions: true` — a `switch` carrying a `default:`
  is trusted; the rule fires ONLY on **default-less** switches that miss a
  member (the genuine "added an enum value, forgot the arm" bug). The strict
  default (`false`) was measured to flag 131 intentional partial-switches across
  svc+runner for 1 real bug — pure noise — so it is deliberately relaxed.
- **`no-console: error`** (`nest`): backends log through `KFLogger`, never
  `console`. Consumers may add a package-local override for bootstrap/scripts.
- **`consistent-type-imports` + `no-import-type-side-effects`** (`react` only):
  standardize `import type`. **Deliberately excluded from `nest`/`lib`** — with
  `emitDecoratorMetadata` (shared-dto entities/DTOs, NestJS DI) the rule would
  erase a decorator-referenced type and collapse the emitted `design:type`
  metadata to `Object`, breaking TypeORM/class-validator/DI at runtime.
- **`no-restricted-syntax` ESM/CJS-interop guards** (all presets): ban
  namespace/named imports of `ipaddr.js` and `jsonwebtoken` — whose function
  exports go `undefined` under a namespace/named import in native ESM (the G5
  crash class). See **Consumer hazard** below before overriding
  `no-restricted-syntax` in a consumer.

### Evaluated and rejected: `import-x` no-cycle / extensions

`eslint-plugin-import-x` was trialed for `no-cycle` (catch the ESM circular-import
TDZ boot crashes) and `extensions` (require explicit `.js`), then dropped after
verification on eslint 10 / import-x 4.16:

- `import-x/extensions` resolves our NodeNext `./foo.js` specifier to the real
  `foo.ts` and demands the import literally say `.ts`, flagging **every correct
  relative import**. A missing extension is already a hard `tsc` error under
  `moduleResolution: nodenext` — the compiler is the real guard.
- `import-x/no-cycle` did **not** detect even a textbook two-file cycle (verified
  via the real CLI + a real config file), so it would be false confidence at a
  heavy graph-build cost. Use `madge --circular` / `dpdm` in CI if we want that
  guard.

## Usage

Each consumer imports a preset, spreads it, then appends **package-local** rules
(import boundaries, i18next sweeps, uuid/orgId guards — these stay per-package).

**Library (logger):**

```js
import lib from '@kineticflux/eslint-config/lib';
export default [...lib, { files: ['src/**/*.ts', 'tests/**/*.ts'] }, { ignores: ['dist/**', 'node_modules/**'] }];
```

**Type-checked library (runner)** — supply the project service locally:

```js
import libTypechecked from '@kineticflux/eslint-config/lib-typechecked';
export default [
  ...libTypechecked,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  /* ...package-local no-restricted-imports boundary blocks... */
];
```

**NestJS backend** — supply the project service locally:

```js
import nest from '@kineticflux/eslint-config/nest';
export default [
  { ignores: ['eslint.config.mjs'] },
  ...nest,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  /* ...package-local rules... */
];
```

**React frontend:**

```js
import react from '@kineticflux/eslint-config/react';
export default [
  ...react,
  /* ...package-local i18next / import-boundary / barrel blocks... */
  { ignores: ['dist/**', 'node_modules/**'] },
];
```

## Deferred: `eslint-plugin-react` + `eslint-plugin-jsx-a11y`

Both are intentionally **not** in the `react` preset: as of 2026-05-30 neither
supports eslint 10 (`eslint-plugin-react@7.37.5` peers `^9.7`,
`eslint-plugin-jsx-a11y@6.10.2` peers `^9`). `react-hooks@7` and
`react-refresh@0.5` do support eslint 10 and ship today. Add the two laggards to
this preset once they publish eslint-10-compatible peers. A consumer that accepts
the peer risk early can force-install them via an npm `overrides` block that
relaxes each plugin's `eslint` peer to the workspace's eslint 10.

**Track eslint-10 readiness (re-check quarterly):**

- `eslint-plugin-react` — <https://github.com/jsx-eslint/eslint-plugin-react/issues/3699>
- `eslint-plugin-jsx-a11y` — <https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/issues/961>

Until both ship, `web/` has no lint guard against `jsx-key` errors in map renders
(subtle UI diffing bugs) or any accessibility rules. Once both publish
eslint-10-compatible releases, add them to `react.js` and remove this section.

## Conventions

- `eslint` is a **peerDependency**; every consumer already has `^10.4.x`.
- Plugins are bundled as `dependencies` so consumers don't re-declare them. The
  one exception is a plugin a consumer references in its OWN local config (e.g.
  `web` keeps `eslint-plugin-i18next`).
- Ships source only — nothing to build or push besides the `.js` files.
- `eslint-plugin-prettier` in `nest` is **intentional** (single-run style gate),
  not an oversight — Prettier's "don't lint with Prettier" guidance is noted and
  consciously declined. See the `nest.js` header comment.

### Consumer hazard: `no-restricted-syntax` is replaced, not merged

Flat config does **not** merge a rule's options — a later config object that sets
`no-restricted-syntax` REPLACES the whole array, silently dropping this package's
ESM/CJS-interop guards (ipaddr.js + jsonwebtoken — both packages whose function
exports go `undefined` under a namespace/named import in native ESM). If a
consumer needs its own `no-restricted-syntax` (uuid / orgId guards, etc.), spread
the combined shared selectors back in:

```js
import { esmCjsInteropRestrictedSyntaxSelectors } from '@kineticflux/eslint-config/restricted-syntax';

export default [
  ...nest,
  {
    rules: {
      'no-restricted-syntax': [
        'error',
        ...esmCjsInteropRestrictedSyntaxSelectors,
        /* ...your package-local selectors... */
      ],
    },
  },
];
```

> `esmCjsInteropRestrictedSyntaxSelectors` bundles every interop guard. The
> narrower `ipaddrRestrictedSyntaxSelectors` / `jsonwebtokenRestrictedSyntaxSelectors`
> are still exported for back-compat, but prefer the combined array so future
> guards travel automatically.

## Contributing

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](./LICENSE)
