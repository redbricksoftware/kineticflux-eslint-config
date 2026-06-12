// Negative fixture (eslint-config-01-F3): deliberately violates a guard rule
// present in EVERY preset (COMMON includes @typescript-eslint/no-explicit-any).
// The smoke's assertFires() lints this and asserts the rule actually REPORTS —
// proving the guard FIRES on real violating input, not merely that it resolves
// in the computed config (which assertGuards already checks). The `any` below is
// the violation; nothing here should ever be "cleaned up".
export function unsafe(value: any): unknown {
  return value;
}
