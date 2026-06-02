// Sanity-load every preset via its PUBLISHED exports subpath and assert it is a
// non-empty flat-config array. Importing through the package name (Node
// self-referencing) rather than a relative `../base.js` path means this also
// validates the package.json `exports` map and `files` list — a preset that
// loads fine on disk but is wired to the wrong subpath (or dropped from `files`)
// is the exact drift that silently breaks all 10 consumers' lint runs, and a
// relative-path smoke would sail right past it. Run with `npm run smoke` from
// the package root.
import pkg from '../package.json' with { type: 'json' };

// PRESETS drives both the smoke-load loop and the cross-check against package.json
// exports. Add/remove entries here when adding/removing a preset subpath. (Later
// tasks populate each entry with sample/typeChecked/requiredRules fields.)
const PRESETS = {
  base: {},
  lib: {},
  'lib-typechecked': {},
  nest: {},
  react: {},
};

// Non-preset public subpaths (helpers / package.json) — exported but NOT smoke-
// loaded as flat-config arrays. Add new non-preset exports here, or the cross-check
// will flag them as untested presets. ('package.json' is listed ahead of Task 7,
// which adds that export.)
const NON_PRESET_SUBPATHS = new Set(['restricted-syntax', 'package.json']);

// Cross-check: every preset is exported, and every preset-shaped export is in the map.
const exportSubpaths = Object.keys(pkg.exports).map((k) => k.replace(/^\.\//, ''));
const presetExports = exportSubpaths.filter((s) => !NON_PRESET_SUBPATHS.has(s));
const mapKeys = Object.keys(PRESETS);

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
    }
  } catch (err) {
    console.error(`✗ ${specifier}: threw on import — ${err.message}`);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
