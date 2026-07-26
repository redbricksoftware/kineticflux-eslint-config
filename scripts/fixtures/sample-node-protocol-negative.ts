// Dedicated firing/non-firing fixture for n/prefer-node-protocol.
//
// `sample-fire-negative.ts` only exercises ONE of the five AST shapes the rule's
// `create()` visits — a plain `import fs from 'fs'` (ImportDeclaration). A rule-behavior
// regression on any of the OTHER four shapes (CallExpression(require), ImportExpression /
// dynamic import, ExportNamedDeclaration, ExportAllDeclaration) — e.g. from a future
// eslint-plugin-n major bump — would reach every `lib`/`lib-typechecked`/`nest` consumer
// (the only three presets that ship this rule) with zero signal. This fixture pairs a bare
// (must-fire) and already-`node:`-prefixed (must-NOT-fire) example of each shape, so
// `assertNodeProtocolFires` in smoke.mjs can assert the exact fired-line count. Nothing
// here should ever be "cleaned up" — the bare imports are intentional violations.
import osBare from 'os'; // ImportDeclaration, bare -> fires
import osCompliant from 'node:url'; // ImportDeclaration, compliant -> must NOT fire

export * from 'path'; // ExportAllDeclaration, bare -> fires
export * from 'node:querystring'; // ExportAllDeclaration, compliant -> must NOT fire

export { createHash as exportedCreateHash } from 'crypto'; // ExportNamedDeclaration, bare -> fires
export { createHash as exportedCreateHash2 } from 'node:zlib'; // ExportNamedDeclaration, compliant -> must NOT fire (zlib re-export name is unchecked, only the specifier matters to this rule)

export async function loadBuiltins(): Promise<void> {
  const dynamicBare = await import('dns'); // ImportExpression, bare -> fires
  const dynamicCompliant = await import('node:stream'); // ImportExpression, compliant -> must NOT fire
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- exercising the require() branch on purpose
  const requiredBare = require('child_process'); // CallExpression(require), bare -> fires
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- exercising the require() branch on purpose
  const requiredCompliant = require('node:events'); // CallExpression(require), compliant -> must NOT fire
  void dynamicBare;
  void dynamicCompliant;
  void requiredBare;
  void requiredCompliant;
}

void osBare;
void osCompliant;
