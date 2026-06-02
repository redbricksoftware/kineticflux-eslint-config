// Public surface for consumers that need their own `no-restricted-syntax` block:
// spread these selectors back in so the ipaddr.js ESM guard survives the rule
// override. See README § "Consumer hazard: no-restricted-syntax is replaced".
export { ipaddrRestrictedSyntaxSelectors } from './_shared.js';
