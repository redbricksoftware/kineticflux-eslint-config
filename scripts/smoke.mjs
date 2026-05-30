// Sanity-load every preset and assert it is a non-empty flat-config array.
// Run with `npm run smoke` from the package root.
const presets = ['base', 'nest', 'react', 'lib', 'lib-typechecked'];

let failed = false;
for (const name of presets) {
  try {
    const mod = await import(`../${name}.js`);
    const cfg = mod.default;
    if (!Array.isArray(cfg) || cfg.length === 0) {
      console.error(`✗ ${name}: default export is not a non-empty array`);
      failed = true;
    } else {
      console.log(`✓ ${name}: ${cfg.length} config object(s)`);
    }
  } catch (err) {
    console.error(`✗ ${name}: threw on import — ${err.message}`);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
