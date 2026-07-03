// Sanity-load every preset via its PUBLISHED exports subpath and assert it is a
// non-empty flat-config array. Importing through the package name (Node
// self-referencing) rather than a relative `../base.js` path means this also
// validates the package.json `exports` map and `files` list — a preset that
// loads fine on disk but is wired to the wrong subpath (or dropped from `files`)
// is the exact drift that silently breaks all 10 consumers' lint runs, and a
// relative-path smoke would sail right past it. Run with `npm run smoke` from
// the package root.
import path from 'node:path';
import { ESLint } from 'eslint';
import pkg from '../package.json' with { type: 'json' };

const fixturesDir = path.join(import.meta.dirname, 'fixtures');

// PRESETS drives both the smoke-load loop and the cross-check against package.json
// exports. Add/remove entries here when adding/removing a preset subpath. Each
// entry specifies the fixture sample file to lint, whether the preset requires
// type-checked rules (which need a projectService pointed at the fixtures tsconfig),
// and the load-bearing guard rules that must be present and enabled in the computed
// config (assertGuards checks these).
const COMMON = ['@typescript-eslint/no-explicit-any', 'unused-imports/no-unused-imports', 'no-restricted-syntax'];
const NODE = 'n/prefer-node-protocol';
const SWITCH = '@typescript-eslint/switch-exhaustiveness-check';

// forbiddenRules (ESLINT-TEST-002): rules that must be ABSENT or off in a preset.
// The PRESETS map is otherwise a presence-only whitelist, so a preset-composition
// mistake that ADDS a runtime-breaking rule is invisible. assertForbidden closes
// that direction.
//
// - no-unused-vars must stay OFF everywhere: it is deliberately delegated to
//   unused-imports (sharedTsRules sets it 'off'); re-enabling it produces
//   duplicate reports on every unused binding.
// - consistent-type-imports + no-import-type-side-effects are REACT-ONLY. In any
//   decorator-bearing preset (base/lib/lib-typechecked/nest) emitDecoratorMetadata
//   + import-type elision collapses design:type metadata and breaks TypeORM /
//   class-validator / Nest DI at runtime (see _shared.js typeImportsConfig). A
//   copy-paste of typeImportsConfig into nest/lib — easy, since react.js spreads
//   it — would auto-fix decorator imports to `import type` across all backends and
//   pass the old smoke. Forbid them everywhere except react.
const COMMON_FORBIDDEN = ['@typescript-eslint/no-unused-vars'];
const TYPE_IMPORT_FORBIDDEN = ['@typescript-eslint/consistent-type-imports', '@typescript-eslint/no-import-type-side-effects'];

const PRESETS = {
  base: { sample: 'sample.ts', typeChecked: false, requiredRules: [...COMMON], forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN] },
  lib: {
    sample: 'sample.ts',
    typeChecked: false,
    requiredRules: [...COMMON, NODE],
    forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN],
  },
  'lib-typechecked': {
    sample: 'sample.ts',
    typeChecked: true,
    requiredRules: [...COMMON, NODE, SWITCH, '@typescript-eslint/no-floating-promises'],
    forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN],
  },
  nest: {
    sample: 'sample.ts',
    typeChecked: true,
    requiredRules: [...COMMON, NODE, SWITCH, '@typescript-eslint/no-floating-promises', 'no-console', 'prettier/prettier'],
    forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN],
  },
  react: {
    sample: 'sample.tsx',
    typeChecked: false,
    // react-hooks/incompatible-library + /unsupported-syntax are the two newer v7
    // rules react.js explicitly pins from 'warn' up to 'error'. Asserting them here
    // makes the smoke catch a silent severity downgrade — the exact regression the
    // pin guards against (eslint-config-01-F4).
    requiredRules: [
      ...COMMON,
      '@typescript-eslint/consistent-type-imports',
      '@typescript-eslint/no-import-type-side-effects',
      'react-hooks/rules-of-hooks',
      'react-hooks/exhaustive-deps',
      'react-hooks/incompatible-library',
      'react-hooks/unsupported-syntax',
    ],
    // react correctly ENABLES the type-import rules (no emitDecoratorMetadata),
    // so only the no-unused-vars policy is forbidden here.
    forbiddenRules: [...COMMON_FORBIDDEN],
  },
};

// Non-preset public subpaths (helpers / package.json) — exported but NOT smoke-
// loaded as flat-config arrays. Add new non-preset exports here, or the cross-check
// will flag them as untested presets. ('restricted-syntax' is the ipaddr-selectors
// helper; 'package.json' is the manifest self-export — neither is a flat-config array.)
const NON_PRESET_SUBPATHS = new Set(['restricted-syntax', 'package.json']);

// Cross-check: every preset is exported, and every preset-shaped export is in the map.
const exportSubpaths = Object.keys(pkg.exports).map((k) => k.replace(/^\.\//, ''));
const presetExports = exportSubpaths.filter((s) => !NON_PRESET_SUBPATHS.has(s));
const mapKeys = Object.keys(PRESETS);

/**
 * Actually run ESLint with the preset against a fixture file. Catches invalid
 * rule IDs and rule-option schema violations that the array check cannot — those
 * only surface when ESLint applies the config to a file. Type-checked presets
 * get a projectService pointed at the fixtures tsconfig (what consumers supply).
 * We do NOT assert zero lint messages (prettier/style deltas are fine) — only
 * that the run did not THROW and produced no config-level error.
 */
async function deepLint(name, meta, presetConfig) {
  const overrideConfig = [...presetConfig];
  if (meta.typeChecked) {
    overrideConfig.push({
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: fixturesDir },
      },
    });
  }
  const eslint = new ESLint({
    cwd: fixturesDir,
    overrideConfigFile: true,
    overrideConfig,
  });
  let results;
  try {
    results = await eslint.lintFiles([meta.sample]);
  } catch (err) {
    return `${name}: threw while linting ${meta.sample} — ${err.message}`;
  }
  const configErrors = results
    .flatMap((r) => r.messages)
    // m.fatal catches parse errors in the fixture; the /was not found/ branch is
    // defense-in-depth (unknown rule IDs and bad rule-option schemas already throw
    // at ESLint init and are caught above).
    .filter((m) => m.fatal || /was not found/i.test(m.message));
  if (configErrors.length > 0) {
    return `${name}: config-level lint error: ${configErrors.map((m) => m.message).join('; ')}`;
  }
  return null;
}

/**
 * Compute the merged config ESLint would apply to the fixture file and assert
 * every load-bearing guard rule is present AND enabled (severity !== 0/off).
 * Directly fails if a preset stops shipping a guard block. Does not need type
 * info (calculateConfigForFile only resolves config), but we still layer the
 * projectService for type-checked presets so the computed config matches what
 * deepLint runs.
 */
async function assertGuards(meta, presetConfig) {
  const overrideConfig = [...presetConfig];
  if (meta.typeChecked) {
    overrideConfig.push({
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: fixturesDir },
      },
    });
  }
  const eslint = new ESLint({
    cwd: fixturesDir,
    overrideConfigFile: true,
    overrideConfig,
  });
  const config = await eslint.calculateConfigForFile(path.join(fixturesDir, meta.sample));
  const missing = meta.requiredRules.filter((rule) => {
    const entry = config.rules?.[rule];
    if (!entry) return true;
    // calculateConfigForFile normalizes every entry to [severity,...] with numeric severity; the scalar/'off' handling is defensive future-proofing.
    const severity = Array.isArray(entry) ? entry[0] : entry;
    // Require ERROR — not merely "not off" (ESLINT-BUG-001/TEST-004/ARCH-003). A
    // guard silently downgraded to 'warn' (numeric 1) passed the old
    // `=== 0 || === 'off'` check, yet every consumer's error-gated lint run
    // (default `eslint`, no --max-warnings 0) would stop failing on it — the exact
    // react-hooks warn→error pin regression this assertion's own comment claims to
    // catch. A guard rule that must fire the build is only meaningful at error.
    return severity !== 2 && severity !== 'error';
  });
  return missing.length > 0 ? `missing/disabled/downgraded guard rule(s) (must be at 'error'): ${missing.join(', ')}` : null;
}

/**
 * The inverse of assertGuards (ESLINT-TEST-002): assert every rule in the
 * preset's `forbiddenRules` is ABSENT or off in the merged config. Catches a
 * preset-composition mistake that ADDS a rule the preset must not carry — e.g.
 * spreading typeImportsConfig (consistent-type-imports) into nest/lib, which the
 * package's own comments identify as runtime-breaking for TypeORM/DI under
 * emitDecoratorMetadata. Presence-only requiredRules cannot see this direction.
 */
async function assertForbidden(meta, presetConfig) {
  const forbidden = meta.forbiddenRules ?? [];
  if (forbidden.length === 0) return null;
  const overrideConfig = [...presetConfig];
  if (meta.typeChecked) {
    overrideConfig.push({
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: fixturesDir },
      },
    });
  }
  const eslint = new ESLint({
    cwd: fixturesDir,
    overrideConfigFile: true,
    overrideConfig,
  });
  const config = await eslint.calculateConfigForFile(path.join(fixturesDir, meta.sample));
  const present = forbidden.filter((rule) => {
    const entry = config.rules?.[rule];
    if (!entry) return false; // absent → fine
    const severity = Array.isArray(entry) ? entry[0] : entry;
    return severity !== 0 && severity !== 'off'; // present AND enabled → violation
  });
  return present.length > 0 ? `forbidden rule(s) present+enabled (must be absent/off): ${present.join(', ')}` : null;
}

// The single guard rule every preset shares (via COMMON) that fires on a plain,
// type-info-free violation. Used by assertFires to prove a guard actually REPORTS
// on real violating input — not merely that it resolves in the computed config.
const FIRE_RULE = '@typescript-eslint/no-explicit-any';
const NEGATIVE_SAMPLE = 'sample-negative.ts';

/**
 * Lint the negative fixture (which contains an `any`) and assert FIRE_RULE
 * actually reports a problem (eslint-config-01-F3). assertGuards proves a guard
 * is CONFIGURED+enabled in the merged config; this proves it FIRES on real
 * violating input, closing the "present-but-inert / mis-scoped so it never runs
 * on the fixture" gap. Scoped to the one rule shared by every preset so a single
 * trivial fixture covers all five without per-preset negative samples.
 */
async function assertFires(meta, presetConfig) {
  const overrideConfig = [...presetConfig];
  if (meta.typeChecked) {
    overrideConfig.push({
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: fixturesDir },
      },
    });
  }
  const eslint = new ESLint({
    cwd: fixturesDir,
    overrideConfigFile: true,
    overrideConfig,
  });
  let results;
  try {
    results = await eslint.lintFiles([NEGATIVE_SAMPLE]);
  } catch (err) {
    return `threw while linting ${NEGATIVE_SAMPLE} — ${err.message}`;
  }
  const fired = results.flatMap((r) => r.messages).some((m) => m.ruleId === FIRE_RULE);
  return fired ? null : `guard rule '${FIRE_RULE}' did NOT fire on the negative fixture (present-but-inert)`;
}

let failed = false;
for (const name of mapKeys) {
  if (!presetExports.includes(name)) {
    console.error(`✗ preset '${name}' is in the smoke map but missing from package.json exports`);
    failed = true;
  }
}
for (const name of presetExports) {
  if (!mapKeys.includes(name)) {
    console.error(`✗ export './${name}' looks like a preset but is not in the smoke map (untested)`);
    failed = true;
  }
}

for (const name of mapKeys) {
  const specifier = `@kineticflux/eslint-config/${name}`;
  try {
    const mod = await import(specifier);
    const cfg = mod.default;
    if (!Array.isArray(cfg) || cfg.length === 0) {
      console.error(`✗ ${specifier}: default export is not a non-empty array`);
      failed = true;
    } else {
      console.log(`✓ ${specifier}: ${cfg.length} config object(s)`);
      const lintErr = await deepLint(name, PRESETS[name], cfg);
      if (lintErr) {
        console.error(`✗ ${specifier}: ${lintErr}`);
        failed = true;
      } else {
        console.log(`✓ ${specifier}: lints a sample cleanly`);
      }
      const guardErr = await assertGuards(PRESETS[name], cfg);
      if (guardErr) {
        console.error(`✗ ${specifier}: ${guardErr}`);
        failed = true;
      } else {
        console.log(`✓ ${specifier}: all ${PRESETS[name].requiredRules.length} guard rules present`);
      }
      const forbiddenErr = await assertForbidden(PRESETS[name], cfg);
      if (forbiddenErr) {
        console.error(`✗ ${specifier}: ${forbiddenErr}`);
        failed = true;
      } else {
        console.log(`✓ ${specifier}: no forbidden rules present`);
      }
      const fireErr = await assertFires(PRESETS[name], cfg);
      if (fireErr) {
        console.error(`✗ ${specifier}: ${fireErr}`);
        failed = true;
      } else {
        console.log(`✓ ${specifier}: guard '${FIRE_RULE}' fires on a violating fixture`);
      }
    }
  } catch (err) {
    console.error(`✗ ${specifier}: threw on import — ${err.message}`);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
