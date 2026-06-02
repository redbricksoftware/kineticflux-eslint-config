// Sanity-load every preset via its PUBLISHED exports subpath and assert it is a
// non-empty flat-config array. Importing through the package name (Node
// self-referencing) rather than a relative `../base.js` path means this also
// validates the package.json `exports` map and `files` list — a preset that
// loads fine on disk but is wired to the wrong subpath (or dropped from `files`)
// is the exact drift that silently breaks all 10 consumers' lint runs, and a
// relative-path smoke would sail right past it. Run with `npm run smoke` from
// the package root.
const subpaths = ['base', 'nest', 'react', 'lib', 'lib-typechecked'];

let failed = false;
for (const name of subpaths) {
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
