// ESM/CJS-interop negative fixture (ESLINT-ARCH-001 / TEST-003 / TEST-005 / QUAL-002).
//
// The four BANNED import shapes that no-restricted-syntax must flag (they resolve
// to `undefined` under native ESM — the G5 crash class), plus the ALLOWED shapes
// it must NOT flag (default import + type-only imports, which are erased at
// compile time). The smoke asserts no-restricted-syntax fires on EXACTLY the four
// banned lines: a selector regression (typo, emptied options, importKind break)
// drops the count, and a broken type-only exemption raises it — either fails.
//
// unused-imports is disabled here so it doesn't add noise; this fixture exists
// purely to exercise the interop selectors. Nothing here should be "cleaned up".
/* eslint-disable unused-imports/no-unused-imports, unused-imports/no-unused-vars */

// BANNED — each must report no-restricted-syntax
import * as ipaddrNs from 'ipaddr.js';
import { parse as ipParse } from 'ipaddr.js';
import * as jwtNs from 'jsonwebtoken';
import { sign as jwtSign } from 'jsonwebtoken';

// ALLOWED — the only ESM-safe value shape (default import); must NOT report
import ipaddrDefault from 'ipaddr.js';
import jwtDefault from 'jsonwebtoken';

// ALLOWED — type-only imports are fully erased, so they cannot hit the runtime
// hazard and must NOT report (the importKind!='type' exemption on both guard sets)
import type { JwtPayload } from 'jsonwebtoken';
import type * as ipaddrType from 'ipaddr.js';

export type _Keep = JwtPayload | typeof ipaddrType;
export const _keep = { ipaddrNs, ipParse, jwtNs, jwtSign, ipaddrDefault, jwtDefault };
