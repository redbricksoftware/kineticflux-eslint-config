// Public surface for consumers that need their own `no-restricted-syntax` block:
// spread these selectors back in so the ESM/CJS-interop guards survive the rule
// override. See README § "Consumer hazard: no-restricted-syntax is replaced".
//
// Prefer `esmCjsInteropRestrictedSyntaxSelectors` — it bundles every interop
// guard (ipaddr.js + jsonwebtoken). The narrower exports are kept for back-compat.
export {
  esmCjsInteropRestrictedSyntaxSelectors,
  ipaddrRestrictedSyntaxSelectors,
  jsonwebtokenRestrictedSyntaxSelectors,
} from './_shared.js';
