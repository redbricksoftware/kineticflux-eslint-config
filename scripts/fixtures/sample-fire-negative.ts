// General firing fixture (ESLINT-TEST-006). Violates the load-bearing guards so
// the smoke can assert each one actually REPORTS on real input — not merely that
// it resolves in the computed config (assertGuards) — closing the "present but
// inert / mis-scoped so it never runs" gap for the highest-value rules. Different
// presets enable different subsets; each preset's `fireRules` names which must
// fire here. Nothing here should ever be "cleaned up".
import fs from 'fs'; // n/prefer-node-protocol: bare specifier, should be `node:fs`
import { readFileSync } from 'node:fs'; // unused → unused-imports/no-unused-imports

export function bad(value: any): void {
  // `value: any` → @typescript-eslint/no-explicit-any
  console.log(value); // no-console (nest)
  void fs; // reference the default import so ONLY readFileSync is unused
  Promise.resolve(1); // floating promise → @typescript-eslint/no-floating-promises (type-checked presets)
}
