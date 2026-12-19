// A History search read as a donor code, with the rules of the Android
// fork's memo journal (DonorCodeQuery.kt): the receipt prints a code as
// XXXX-XXXX-X, and a donor types it in any case, with or without spaces,
// dashes and the check symbol.

import { CHECK_SYMBOLS, CROCKFORD, donorCode } from './aq1Memo';
import type { Aq1Tag } from './aq1Memo';

const CODE_LENGTH = 8;
const MIN_PART = 4;
const DASHES = '\\-\u2010\u2011\u2012\u2013\u2014\u2212';
const SPACE =
  '\\t\\n\\v\\f\\r\\x1c-\\x20\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const IGNORED = new RegExp(`[${SPACE}${DASHES}]`, 'g');
const EDGE_SPACE = new RegExp(`^[${SPACE}]+|[${SPACE}]+$`, 'g');
const ASCII_SPACE = ' \\t\\n\\v\\f\\r';
const RECEIPT = new RegExp(
  `^[^${ASCII_SPACE}]{4}[${ASCII_SPACE}${DASHES}]+[^${ASCII_SPACE}]{4}[${ASCII_SPACE}${DASHES}]+[^${ASCII_SPACE}]$`,
);

const trim = (query: string) => query.replace(EDGE_SPACE, '');

const clean = (query: string) =>
  query
    .replace(IGNORED, '')
    .toUpperCase()
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0');

const isCode = (text: string) =>
  text.split('').every(c => CROCKFORD.includes(c));

/** The donor code a query names: 4 to 8 code characters, or the 8 before a matching check symbol. */
export const donorCodeKey = (query: string): string | undefined => {
  const code = clean(query);
  if (code.length >= MIN_PART && code.length <= CODE_LENGTH && isCode(code)) {
    return code;
  }
  return code.length === CODE_LENGTH + 1 ? donorCode(code) : undefined;
};

/** True for a query with a digit or in the receipt form whose check symbol differs from its code's. */
export const checkSymbolMismatch = (query: string): boolean => {
  const code = clean(query);
  const codeLike =
    code.length === CODE_LENGTH + 1 &&
    isCode(code.slice(0, CODE_LENGTH)) &&
    CHECK_SYMBOLS.includes(code[CODE_LENGTH]);
  const typedAsCode = /[0-9]/.test(query) || RECEIPT.test(trim(query));
  return codeLike && typedAsCode && donorCode(code) === undefined;
};

/** True when a donor code holds the typed query or the code the query names. */
export const matchesDonorCode = (code: string, query: string): boolean => {
  const typed = trim(query);
  if (!typed) {
    return true;
  }
  const key = donorCodeKey(typed);
  return (
    code.toLowerCase().includes(typed.toLowerCase()) ||
    (key !== undefined && code.includes(key))
  );
};

/** True for every tag with a blank query, else for a donation or a vote whose donor code matches. */
export const tagMatchesDonorQuery = (tag: Aq1Tag, query: string): boolean =>
  !trim(query) || ('code' in tag && matchesDonorCode(tag.code, query));
