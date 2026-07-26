// Sanity-load every preset via its PUBLISHED exports subpath and assert it is a
// non-empty flat-config array. Importing through the package name (Node
// self-referencing) rather than a relative `../base.js` path validates the
// package.json `exports` MAP — a preset wired to the wrong subpath throws here.
//
// It does NOT validate the `files` allowlist (ESLINT-ARCH-002/QUAL-001/TEST-001):
// Node self-referencing resolves against the on-disk working tree, where every
// file exists regardless of `files`; that allowlist only takes effect when npm
// packs the tarball for a `github:` consumer install (clone → prepare → pack).
// So a preset (or _shared.js) dropped from `files` would resolve fine locally and
// in CI yet be MISSING from every consumer's installed copy (ERR_MODULE_NOT_FOUND
// on their next `npm update`). assertPacklist() below runs `npm pack --dry-run`
// and asserts every exports target + _shared.js + README.md survives packing,
// closing that gap. Run with `npm run smoke` from the package root.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ESLint } from 'eslint';
import pkg from '../package.json' with { type: 'json' };

const packageRoot = path.join(import.meta.dirname, '..');
const fixturesDir = path.join(import.meta.dirname, 'fixtures');

/**
 * Files-list drift guard (ESLINT-ARCH-002/QUAL-001/TEST-001). Runs
 * `npm pack --dry-run --json` — which applies the package.json `files` allowlist
 * exactly as a `github:` consumer install does — and asserts every exports-map
 * target, plus the shared _shared.js helper and README.md, is in the packed
 * tarball. A file present on disk but omitted from `files` (the near-miss that
 * happened with restricted-syntax.js) would pass the self-referencing import
 * checks yet break every consumer install; only a pack-based check sees it.
 */
function assertPacklist() {
  let packed;
  try {
    const out = execFileSync('npm', ['pack', '--dry-run', '--json'], { cwd: packageRoot, encoding: 'utf8' });
    packed = JSON.parse(out);
  } catch (err) {
    return `npm pack --dry-run failed: ${err.message}`;
  }
  const entry = Array.isArray(packed) ? packed[0] : packed;
  const packedPaths = new Set((entry?.files ?? []).map((f) => f.path));
  // Every exports target file (base.js, nest.js, react.js, lib.js,
  // lib-typechecked.js, restricted-syntax.js, package.json) + the shared helper
  // that all presets import + the README that documents the consumer hazards.
  const exportTargets = [...new Set(Object.values(pkg.exports).map((v) => v.replace(/^\.\//, '')))];
  const required = [...exportTargets, '_shared.js', 'README.md'];
  const missing = required.filter((f) => !packedPaths.has(f));
  return missing.length > 0 ? `files-list drift — not in the packed tarball (add to package.json "files"): ${missing.join(', ')}` : null;
}

// PRESETS drives both the smoke-load loop and the cross-check against package.json
// exports. Add/remove entries here when adding/removing a preset subpath. Each
// entry specifies the fixture sample file to lint, whether the preset requires
// type-checked rules (which need a projectService pointed at the fixtures tsconfig),
// and the load-bearing guard rules that must be present and enabled in the computed
// config (assertGuards checks these).
// unused-imports/no-unused-vars carries the whole `^_` ignore policy that replaces
// the disabled @typescript-eslint/no-unused-vars (sharedTsRules sets that 'off').
// Asserting it here (ESLINT-TEST-010) makes dropping the block — which would leave
// consumers with NO unused-variable linting at all — a smoke failure.
const COMMON = ['@typescript-eslint/no-explicit-any', 'unused-imports/no-unused-imports', 'unused-imports/no-unused-vars', 'no-restricted-syntax'];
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

// fireRules (ESLINT-TEST-006): rules that must actually REPORT on the general
// firing fixture (sample-fire-negative.ts), not merely resolve in the config.
// no-explicit-any + unused-imports fire in every preset; the Node/type-checked
// guards are added per preset that ships them. (no-restricted-syntax has its own
// dedicated interop firing test — see assertInteropFires.)
const FIRE_COMMON = ['@typescript-eslint/no-explicit-any', 'unused-imports/no-unused-imports'];
const FLOATING = '@typescript-eslint/no-floating-promises';

const PRESETS = {
  base: { sample: 'sample.ts', typeChecked: false, requiredRules: [...COMMON], forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN], fireRules: [...FIRE_COMMON] },
  lib: {
    sample: 'sample.ts',
    typeChecked: false,
    requiredRules: [...COMMON, NODE],
    forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN],
    fireRules: [...FIRE_COMMON, NODE],
  },
  'lib-typechecked': {
    sample: 'sample.ts',
    typeChecked: true,
    requiredRules: [...COMMON, NODE, SWITCH, FLOATING],
    forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN],
    fireRules: [...FIRE_COMMON, NODE, FLOATING],
  },
  nest: {
    sample: 'sample.ts',
    typeChecked: true,
    requiredRules: [...COMMON, NODE, SWITCH, FLOATING, 'no-console', 'prettier/prettier'],
    forbiddenRules: [...COMMON_FORBIDDEN, ...TYPE_IMPORT_FORBIDDEN],
    fireRules: [...FIRE_COMMON, NODE, FLOATING, 'no-console'],
  },
  react: {
    sample: 'sample.tsx',
    typeChecked: false,
    // react-hooks/incompatible-library + /unsupported-syntax are the two newer v7
    // rules react.js explicitly pins from 'warn' up to 'error'. Asserting them here
    // makes the smoke catch a silent severity downgrade — the exact regression the
    // pin guards against.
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
    fireRules: [...FIRE_COMMON],
  },
};

// Non-preset public subpaths (helpers / package.json) — exported but NOT smoke-
// loaded as flat-config arrays. Add new non-preset exports here, or the cross-check
// will flag them as untested presets. ('restricted-syntax' is the ESM/CJS-interop
// selectors helper — ipaddr.js + jsonwebtoken — exercised by assertRestrictedSyntaxSubpath
// below, not the preset loop; 'package.json' is the manifest self-export.)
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
  if (missing.length > 0) return `missing/disabled/downgraded guard rule(s) (must be at 'error'): ${missing.join(', ')}`;
  // ESLINT-TEST-003: no-restricted-syntax present at 'error' but with an EMPTIED
  // options array (`['error']`, no selectors) enforces nothing — assertGuards'
  // presence+severity check alone passes it. Require the selector options to be
  // present. (The interop firing test proves the selectors actually MATCH; this
  // catches an emptied-options regression in every preset, incl. the type-checked
  // ones the firing test doesn't exercise.)
  if (meta.requiredRules.includes('no-restricted-syntax')) {
    const nrs = config.rules?.['no-restricted-syntax'];
    if (Array.isArray(nrs) && nrs.length <= 1) {
      return `no-restricted-syntax is present at 'error' but carries no selector options (present-but-inert)`;
    }
  }
  // ESLINT-TEST-009: considerDefaultExhaustiveForUnions:true is switch-exhaustiveness-
  // check's load-bearing option — the default (false) flagged 131 intentional partial
  // switches across svc+runner for 1 real bug. Present-at-error passes the severity
  // check even if the option is dropped, so assert it explicitly on the presets that
  // ship the rule (nest, lib-typechecked).
  if (meta.requiredRules.includes(SWITCH)) {
    const sw = config.rules?.[SWITCH];
    const opts = Array.isArray(sw) ? sw[1] : undefined;
    if (opts?.considerDefaultExhaustiveForUnions !== true) {
      return `${SWITCH} is missing considerDefaultExhaustiveForUnions:true (reverting to the default would flood consumers with false positives)`;
    }
  }
  return null;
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

// ESM/CJS-interop firing test (ESLINT-ARCH-001/TEST-003/TEST-005/QUAL-002).
// The interop `no-restricted-syntax` selectors are the package's raison-d'être
// guards (the G5 crash class), and consumers' own jest suites are documented as
// blind to it — so this smoke is the ONLY behavior test anywhere for them.
const INTEROP_SAMPLE = 'sample-interop-negative.ts';
// The four banned import shapes must fire; the two default imports and the two
// type-only imports must NOT — so exactly 4 no-restricted-syntax reports.
const EXPECTED_INTEROP_FIRES = 4;
// General firing fixture for the non-interop guards (ESLINT-TEST-006).
const FIRE_SAMPLE = 'sample-fire-negative.ts';

/**
 * Lint the interop negative fixture and assert `no-restricted-syntax` reports on
 * EXACTLY the four banned ipaddr.js/jsonwebtoken import shapes — not the default
 * imports, not the type-only imports. A selector regression (typo, emptied
 * options, importKind attribute break across an ESLint/parser major) drops the
 * count below 4; a broken type-only exemption raises it above 4. Either fails.
 * Run non-type-checked (no-restricted-syntax is AST-only and the banned modules
 * need not resolve); the caller passes base + react to cover both composition
 * paths (base-derived and non-base-derived).
 */
async function assertInteropFires(presetConfig) {
  const eslint = new ESLint({ cwd: fixturesDir, overrideConfigFile: true, overrideConfig: presetConfig });
  let results;
  try {
    results = await eslint.lintFiles([INTEROP_SAMPLE]);
  } catch (err) {
    return `threw while linting ${INTEROP_SAMPLE} — ${err.message}`;
  }
  const fired = results.flatMap((r) => r.messages).filter((m) => m.ruleId === 'no-restricted-syntax');
  if (fired.length !== EXPECTED_INTEROP_FIRES) {
    return `no-restricted-syntax fired on ${fired.length} interop line(s), expected exactly ${EXPECTED_INTEROP_FIRES} banned shape(s) — a selector regression or broken type-only exemption. Fired lines: ${fired.map((m) => m.line).join(', ') || 'none'}`;
  }
  return null;
}

// n/prefer-node-protocol dedicated firing test (dependency-risk finding #43,
// eslint-plugin-n 17->18 major bump, 2026-07-26). FIRE_SAMPLE above only exercises
// ONE of the five AST shapes the rule's `create()` visits (a plain `import 'fs'` —
// ImportDeclaration). eslint-plugin-n is bundled as a regular dependency and floats
// via the unpinned `github:` install every consumer uses, so a future major that
// changes require()/export/dynamic-import handling would reach every `lib`/
// `lib-typechecked`/`nest` consumer with zero signal from FIRE_SAMPLE alone. This
// fixture pairs a bare (must-fire) and already-`node:`-prefixed (must-NOT-fire)
// example of each of the five shapes.
const NODE_PROTOCOL_SAMPLE = 'sample-node-protocol-negative.ts';
const EXPECTED_NODE_PROTOCOL_FIRES = 5;

/**
 * Lint the dedicated node-protocol fixture and assert n/prefer-node-protocol
 * reports on EXACTLY the five bare-specifier shapes (ImportDeclaration,
 * ExportAllDeclaration, ExportNamedDeclaration, ImportExpression,
 * CallExpression(require)) — not the five already-compliant `node:`-prefixed
 * pairs alongside them. Only called for presets that ship the rule (lib,
 * lib-typechecked, nest — see PRESETS' requiredRules).
 */
async function assertNodeProtocolFires(meta, presetConfig) {
  const overrideConfig = [...presetConfig];
  if (meta.typeChecked) {
    overrideConfig.push({
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: fixturesDir },
      },
    });
  }
  const eslint = new ESLint({ cwd: fixturesDir, overrideConfigFile: true, overrideConfig });
  let results;
  try {
    results = await eslint.lintFiles([NODE_PROTOCOL_SAMPLE]);
  } catch (err) {
    return `threw while linting ${NODE_PROTOCOL_SAMPLE} — ${err.message}`;
  }
  const fired = results.flatMap((r) => r.messages).filter((m) => m.ruleId === NODE);
  if (fired.length !== EXPECTED_NODE_PROTOCOL_FIRES) {
    return `${NODE} fired on ${fired.length} line(s) in ${NODE_PROTOCOL_SAMPLE}, expected exactly ${EXPECTED_NODE_PROTOCOL_FIRES} bare-specifier shape(s) — a rule regression (e.g. a future eslint-plugin-n bump changing require/export/dynamic-import handling). Fired lines: ${fired.map((m) => m.line).join(', ') || 'none'}`;
  }
  return null;
}

/**
 * Lint the general firing fixture and assert every rule in the preset's
 * `fireRules` actually REPORTS (ESLINT-TEST-006).
 * assertGuards proves a guard is CONFIGURED+enabled; this proves it FIRES on real
 * violating input — the "present-but-inert / mis-scoped so it never runs on the
 * fixture" gap. Covers the highest-value guards (no-floating-promises, no-console,
 * prefer-node-protocol, unused-imports, no-explicit-any). Type-checked rules like
 * no-floating-promises can only be proven this way — assertGuards resolves config
 * without type info, so an inert type-checked rule (degraded projectService/type
 * plumbing) would otherwise pass.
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
    results = await eslint.lintFiles([FIRE_SAMPLE]);
  } catch (err) {
    return `threw while linting ${FIRE_SAMPLE} — ${err.message}`;
  }
  const fired = new Set(results.flatMap((r) => r.messages).map((m) => m.ruleId));
  const inert = (meta.fireRules ?? []).filter((rule) => !fired.has(rule));
  return inert.length > 0 ? `guard rule(s) present but did NOT fire on the negative fixture (present-but-inert): ${inert.join(', ')}` : null;
}

/**
 * The public ./restricted-syntax subpath (ESLINT-BUG-005/QUAL-008/TEST-011/XUX-005/
 * ARCH-007) is the documented consumer escape hatch for the flat-config
 * replace-not-merge hazard — the ONLY way a consumer that defines its own
 * no-restricted-syntax block keeps the G5 interop guards alive (README § "Consumer
 * hazard"). The preset loop never imports it (it is in NON_PRESET_SUBPATHS), so a
 * rename of the three re-exported selector arrays in _shared.js, or a broken
 * exports-map entry, would keep every preset loading fine while breaking every
 * consumer that spreads the guards back in. Load it here and assert its three named
 * exports resolve to non-empty {selector,message} arrays, and that the combined
 * array equals the two narrower ones concatenated.
 */
async function assertRestrictedSyntaxSubpath() {
  let mod;
  try {
    mod = await import('@kineticflux/eslint-config/restricted-syntax');
  } catch (err) {
    return `./restricted-syntax threw on import — ${err.message}`;
  }
  const names = ['esmCjsInteropRestrictedSyntaxSelectors', 'ipaddrRestrictedSyntaxSelectors', 'jsonwebtokenRestrictedSyntaxSelectors'];
  for (const n of names) {
    const arr = mod[n];
    if (!Array.isArray(arr) || arr.length === 0) return `export ${n} is not a non-empty array`;
    const bad = arr.find((s) => typeof s?.selector !== 'string' || typeof s?.message !== 'string');
    if (bad) return `export ${n} has an element missing a string selector/message`;
  }
  const { esmCjsInteropRestrictedSyntaxSelectors: combined, ipaddrRestrictedSyntaxSelectors: ipaddr, jsonwebtokenRestrictedSyntaxSelectors: jwt } = mod;
  if (combined.length !== ipaddr.length + jwt.length) {
    return `esmCjsInteropRestrictedSyntaxSelectors (${combined.length}) != ipaddr (${ipaddr.length}) + jsonwebtoken (${jwt.length})`;
  }
  return null;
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

// Files-list drift guard — runs once (not per-preset).
const packErr = assertPacklist();
if (packErr) {
  console.error(`✗ package pack: ${packErr}`);
  failed = true;
} else {
  console.log('✓ package pack: every exports target + _shared.js + README.md survives the files allowlist');
}

// ./restricted-syntax helper subpath guard — runs once (not per-preset).
const rsErr = await assertRestrictedSyntaxSubpath();
if (rsErr) {
  console.error(`✗ ./restricted-syntax: ${rsErr}`);
  failed = true;
} else {
  console.log('✓ ./restricted-syntax: 3 named selector exports resolve to non-empty {selector,message} arrays');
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
        console.log(`✓ ${specifier}: all ${PRESETS[name].fireRules.length} fire rule(s) report on a violating fixture`);
      }
      // n/prefer-node-protocol dedicated firing test — only presets that ship the
      // rule (lib, lib-typechecked, nest) carry it in requiredRules.
      if (PRESETS[name].requiredRules.includes(NODE)) {
        const nodeProtocolErr = await assertNodeProtocolFires(PRESETS[name], cfg);
        if (nodeProtocolErr) {
          console.error(`✗ ${specifier}: ${nodeProtocolErr}`);
          failed = true;
        } else {
          console.log(`✓ ${specifier}: n/prefer-node-protocol fires on exactly the ${EXPECTED_NODE_PROTOCOL_FIRES} bare-specifier shapes (import/export/dynamic-import/require)`);
        }
      }
      // Interop selectors are AST-only and identical across presets; exercise them
      // on base (base-derived path) and react (non-base-derived path).
      if (name === 'base' || name === 'react') {
        const interopErr = await assertInteropFires(cfg);
        if (interopErr) {
          console.error(`✗ ${specifier}: ${interopErr}`);
          failed = true;
        } else {
          console.log(`✓ ${specifier}: no-restricted-syntax fires on exactly the ${EXPECTED_INTEROP_FIRES} banned interop shapes`);
        }
      }
    }
  } catch (err) {
    console.error(`✗ ${specifier}: threw on import — ${err.message}`);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
