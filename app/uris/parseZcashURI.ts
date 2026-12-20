import { Base64 } from 'js-base64';
import Url from 'url-parse';
import ZcashURITargetClass from './classes/ZcashURITargetClass';
import {
  ServerType,
  ErrorKeyed,
  errorKeyed,
  GlobalConst,
  ZcashUriFieldEnum,
} from '@app/AppState';
import Utils from '@app/utils';
import { isZnsAlias } from './znsName';

export type ZcashUriErrorKey =
  | 'uris.baduri'
  | 'uris.notvalid'
  | 'uris.notvalidparameter'
  | 'uris.notvalidvalue'
  | 'uris.duplicateparameter'
  | 'uris.memo-too-long'
  | 'uris.base64'
  | 'uris.amount'
  | 'uris.noparameter'
  | 'uris.noaddress'
  | 'uris.multiple-payments'
  | 'uris.memo-not-allowed'
  | 'uris.memo-hidden-text'
  | 'uris.name-not-address';

// Audit Issue H — a failure result carries no target at all, so a
// malformed URI cannot prefill Send state. Audit Issue R — the parser
// fails fast on the first defect and reports it as an ErrorKey plus the
// offending fragment; the display edge renders the prose.
export type ParseZcashUriResult =
  | { kind: 'paymentTarget'; target: ZcashURITargetClass }
  | ErrorKeyed<ZcashUriErrorKey>;

const err = (
  errorKey: ZcashUriErrorKey,
  param?: string,
): ErrorKeyed<ZcashUriErrorKey> => errorKeyed(errorKey, param);

const zecDecimal = /^\d+(\.\d{1,8})?$/;
/** A ZIP 321 parameter index: `.1` to `.9999`, no leading zero. */
const paramIndex = /^[1-9]\d{0,3}$/;
/** ZIP 321 memo text: base64url without `=` padding. */
const base64url = /^[A-Za-z0-9_-]*$/;
/**
 * An invisible format character (bidi controls and marks, zero-width space,
 * word joiner, invisible operators, tag characters, BOM), a line or paragraph
 * separator, or a Hangul or Mongolian filler. The two joiners U+200C and
 * U+200D stay allowed, as emoji and Persian text need them, and so does the
 * soft hyphen U+00AD that text copied from the web carries; it is kept as is.
 */
const HIDDEN_TEXT =
  /(?![\u200c\u200d\u00ad])[\p{Cf}\u2028\u2029\u115f\u1160\u3164\uffa0\u180e]/u;

/**
 * The query of a URI as ordered name and value pairs, percent-decoded with
 * `+` kept as a plus sign, or null when an escape is malformed.
 */
const queryPairs = (query: string): [string, string][] | null => {
  const pairs: [string, string][] = [];
  for (const part of query.replace(/^\?/, '').split('&')) {
    if (!part) {
      continue;
    }
    const eq = part.indexOf('=');
    const name = eq < 0 ? part : part.slice(0, eq);
    const raw = eq < 0 ? '' : part.slice(eq + 1);
    try {
      pairs.push([decodeURIComponent(name), decodeURIComponent(raw)]);
    } catch {
      return null;
    }
  }
  return pairs;
};

const parseZcashURI = async (
  uri: string,
  server: ServerType,
): Promise<ParseZcashUriResult> => {
  if (!uri) {
    return err('uris.baduri');
  }

  const parsedUri = new Url(uri, false);
  if (!parsedUri || parsedUri.protocol.toLowerCase() !== GlobalConst.zcash) {
    return err('uris.baduri');
  }

  const targets: Map<number, ZcashURITargetClass> = new Map();

  // The first address is special, it can be the "host" part of the URI
  const address = parsedUri.pathname;

  if (address) {
    const validAddress: { isValid: boolean; shieldedOnlyUA: string } =
      await Utils.isValidAddress(address, server.chainName);

    if (!validAddress.isValid) {
      return err(
        isZnsAlias(address) ? 'uris.name-not-address' : 'uris.notvalid',
      );
    }
    targets.set(0, new ZcashURITargetClass(address));
  }

  const params = queryPairs(String(parsedUri.query));
  if (params === null) {
    return err('uris.notvalidvalue');
  }
  const seen = new Set<string>();

  for (const [q, value] of params) {
    const [qName, qIdxS, extra] = q.split('.');
    if (typeof extra !== 'undefined') {
      return err('uris.notvalidparameter', q);
    }
    if (typeof qIdxS !== 'undefined' && !paramIndex.test(qIdxS)) {
      return err('uris.notvalidparameter', q);
    }
    if (seen.has(q)) {
      return err('uris.duplicateparameter', qName);
    }
    seen.add(q);

    const qIdx = typeof qIdxS === 'undefined' ? 0 : parseInt(qIdxS, 10);

    let target = targets.get(qIdx);
    if (!target) {
      target = new ZcashURITargetClass();
      targets.set(qIdx, target);
    }

    switch (qName.toLowerCase()) {
      case ZcashUriFieldEnum.address:
        if (typeof target.address !== 'undefined') {
          return err('uris.duplicateparameter', qName);
        }
        const validAddress: { isValid: boolean; shieldedOnlyUA: string } =
          await Utils.isValidAddress(value, server.chainName);

        if (!validAddress.isValid) {
          return err(
            isZnsAlias(value) ? 'uris.name-not-address' : 'uris.notvalid',
          );
        }
        target.address = value;
        break;
      case ZcashUriFieldEnum.label:
        if (typeof target.label !== 'undefined') {
          return err('uris.duplicateparameter', qName);
        }
        target.label = value;
        break;
      case ZcashUriFieldEnum.message:
        if (typeof target.message !== 'undefined') {
          return err('uris.duplicateparameter', qName);
        }
        target.message = value;
        break;
      case ZcashUriFieldEnum.memo:
        if (typeof target.memoBase64 !== 'undefined') {
          return err('uris.duplicateparameter', qName);
        }
        // Audit Issue O — bound the memo BEFORE decoding. Base64 encoding
        // groups 3 input bytes into 4 output chars, so the largest valid
        // base64 string that decodes to N bytes is `4 * ceil(N / 3)` chars
        // (including padding). Rejecting on the encoded length first avoids
        // allocating the decoded buffer for a malicious URI that ships a
        // multi-MB memo parameter. The previous code silently truncated,
        // which the audit explicitly recommended against — untrusted input
        // should be rejected, not partially accepted into Send state.
        const maxBase64Length = 4 * Math.ceil(GlobalConst.memoMaxLength / 3);
        if (value.length > maxBase64Length) {
          return err('uris.memo-too-long', qName);
        }
        if (!base64url.test(value) || value.length % 4 === 1) {
          return err('uris.base64', value);
        }
        if (Base64.toUint8Array(value).length > GlobalConst.memoMaxLength) {
          return err('uris.memo-too-long', qName);
        }
        target.memoString = Base64.decode(value);
        if (HIDDEN_TEXT.test(target.memoString)) {
          return err('uris.memo-hidden-text');
        }
        target.memoBase64 = Base64.encode(target.memoString);
        break;
      case ZcashUriFieldEnum.amount:
        if (typeof target.amount !== 'undefined') {
          return err('uris.duplicateparameter', qName);
        }
        const a = parseFloat(value);
        if (!zecDecimal.test(value) || a > 21_000_000) {
          return err('uris.amount', value);
        }
        target.amount = a;
        break;
      default:
        return err('uris.noparameter', qName);
    }
  }

  // Send pays one recipient, so a request for several payments is refused
  // whole.
  if (targets.size > 1) {
    return err('uris.multiple-payments');
  }

  const [firstTarget] = targets.values();

  // If there is only 1 entry, make sure it has at least an address
  if (typeof firstTarget?.address === 'undefined') {
    return err('uris.noaddress');
  }

  if (
    typeof firstTarget.memoBase64 !== 'undefined' &&
    !(await Utils.isValidOrchardOrSaplingAddress(
      firstTarget.address,
      server.chainName,
    ))
  ) {
    return err('uris.memo-not-allowed');
  }

  return { kind: 'paymentTarget', target: firstTarget };
};

export default parseZcashURI;
