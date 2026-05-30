# @kineticflux/eslint-config

Shared ESLint **flat-config** presets for the kineticflux workspace. Plain JS,
no build step. Consumed via GitHub URL (never `file:` — symlinks break flat-config
plugin resolution and decorator metadata):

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

| Preset | For | Bakes in |
|---|---|---|
| `./base` | (foundation) | eslint recommended + tseslint recommended + `no-explicit-any: error` + `no-unused-vars` (`^_` ignore) |
| `./lib` | logger, shared-dto | base + Node/Jest globals + ESM |
| `./lib-typechecked` | runner | like `lib` but `recommendedTypeChecked` (catches floating promises) |
| `./nest` | eval-svc, svc, token-svc, sse-gateway | recommendedTypeChecked + prettier + `no-floating-promises: error` + Node/Jest globals + ESM |
| `./react` | web, eval-svc-ui, token-svc-ui | recommended + react-hooks + react-refresh + browser globals + JSX |

## Usage

Each consumer imports a preset, spreads it, then appends **package-local** rules
(import boundaries, i18next sweeps, uuid/orgId guards — these stay per-package).

**Library (logger):**
```js
import lib from '@kineticflux/eslint-config/lib';
export default [
  ...lib,
  { files: ['src/**/*.ts', 'tests/**/*.ts'] },
  { ignores: ['dist/**', 'node_modules/**'] },
];
```

**Type-checked library (runner)** — supply the project service locally:
```js
import libTypechecked from '@kineticflux/eslint-config/lib-typechecked';
export default [
  ...libTypechecked,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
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
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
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
the peer risk early can force-install them via an npm `overrides` block — see the
punch-list for the exact snippet.

## Conventions

- `eslint` is a **peerDependency**; every consumer already has `^10.4.x`.
- Plugins are bundled as `dependencies` so consumers don't re-declare them. The
  one exception is a plugin a consumer references in its OWN local config (e.g.
  `web` keeps `eslint-plugin-i18next`).
- Ships source only — nothing to build or push besides the `.js` files.
