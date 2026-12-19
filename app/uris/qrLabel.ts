// The `label` of a scanned or pasted zcash: request can claim a ZNS name.
// This reads that claim and compares it with what ZNS says, so a QR that
// calls itself alice.zec while paying someone else does not pass quietly.

import { cleaned, parseTypedName } from './znsName';
import type { ZnsResolution } from './resolveZnsName';

/** What the label of a request claims. */
export type QrLabelClaim =
  | { kind: 'none' }
  | { kind: 'name'; alias: string }
  | { kind: 'lookalike'; label: string };

/** Where the check of a request's label name stands. */
export type QrLabelCheck =
  | { kind: 'none' }
  | { kind: 'unchecked'; alias: string }
  | { kind: 'checking'; alias: string }
  | { kind: 'match'; alias: string }
  | { kind: 'mismatch'; alias: string }
  | { kind: 'nobody'; alias: string }
  | { kind: 'unreachable'; alias: string }
  | { kind: 'lookalike'; label: string };

const SUFFIX = /\.(?:zcash|zec)$/i;
/** Characters that draw nothing on their own: format and control characters and combining marks. */
const INVISIBLE = /[\p{Cf}\p{Cc}\p{Mn}\p{Me}]/gu;

/** The ZNS name a label claims: only a label that ends in .zcash or .zec, so a plain "Alice" claims none. */
export const qrLabelClaim = (label: string | undefined): QrLabelClaim => {
  if (!label) {
    return { kind: 'none' };
  }
  const text = cleaned(label);
  if (SUFFIX.test(text)) {
    const typed = parseTypedName(text);
    if (typed.kind === 'alias') {
      return { kind: 'name', alias: typed.alias };
    }
    if (typed.kind === 'lookalike') {
      return { kind: 'lookalike', label: text };
    }
  }
  // A name hidden behind invisible, direction or combining characters, the
  // suffix included, reads as that name on screen, so it is flagged rather
  // than ignored.
  const shown = cleaned(text.replace(INVISIBLE, ''));
  if (
    shown !== text &&
    SUFFIX.test(shown) &&
    parseTypedName(shown).kind !== 'none'
  ) {
    return { kind: 'lookalike', label: text };
  }
  return { kind: 'none' };
};

/** The check of a claimed name from the ZNS answer and the address the request pays. */
export const qrLabelVerdict = (
  alias: string,
  resolution: ZnsResolution,
  address: string,
): QrLabelCheck => {
  if (resolution.ok) {
    return resolution.address === address
      ? { kind: 'match', alias }
      : { kind: 'mismatch', alias };
  }
  if (resolution.reason === 'not-found') {
    return { kind: 'nobody', alias };
  }
  if (resolution.reason === 'unsupported-chain') {
    return { kind: 'none' };
  }
  return { kind: 'unreachable', alias };
};

/** Whether the check holds the review until the user ticks the box. It fails closed. */
export const qrLabelNeedsTick = (check: QrLabelCheck): boolean =>
  check.kind !== 'none' && check.kind !== 'match';
