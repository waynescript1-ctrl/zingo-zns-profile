// The ZNS name rules, kept apart from the resolver so code that only
// compares names does not load the ZNS SDK.

// The protocol's own name rule, wrapped in the suffix this app puts around
// it. The SDK ships an `isValidName` but does not export it, so this is the
// one piece of ZNS knowledge kept here; zingo-pc carries the same expression.
//
// The suffix is ours, not the protocol's: a registration is the bare name and
// the rules forbid a dot inside it, so the indexer never sees ".zcash" or
// ".zec" and cannot tell them apart.
//
// Which is why this list stays closed rather than becoming "anything after a
// dot". Accepting any suffix would turn a fumbled address, a domain or half
// an email into a silent lookup of whoever owns its first label, and hand
// back a real address to send funds to. These two earn their place by being
// in circulation — .zcash from zcashnames itself, .zec from Edge, which hands
// out names in that form — and nothing else is.
const ZNS_ALIAS = /^([a-z0-9]{1,62})\.(?:zcash|zec)$/i;
const BARE_NAME = /^[a-z0-9]{1,62}$/i;
const EDGES =
  /^[\s\u200b-\u200d\u2060\ufeff]+|[\s\u200b-\u200d\u2060\ufeff]+$/g;
const WIDE_DOTS = /[\uff0e\u3002\uff61]/g;
const ANY_SCRIPT_ALIAS = /^[\p{L}\p{N}]{1,62}\.(?:zcash|zec)$/iu;
const ANY_SCRIPT_BARE = /^[\p{L}\p{N}]{1,62}$/u;
const LATIN = /[a-z]/i;
const NON_ASCII = /[^ -~]/;
/** Zero-width, joiner, byte-order and direction characters: they draw nothing between the letters of a name. */
const INNER_HIDDEN =
  /[\u00ad\u034f\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/gu;
/**
 * The start of every Zcash address kind. A bare word that begins with one is
 * never looked up as a name, whatever its length, so an address typed one
 * character at a time never reaches the indexer as `<prefix>.zec`.
 */
const ADDRESS_PREFIX =
  /^(u1|utest|uregtest|zs|ztestsapling|zregtestsapling|t1|t3|tm|tex)/i;

/** The text of a typed or pasted name without invisible edges, with wide dots as dots and one closing dot dropped. */
export const cleaned = (text: string): string =>
  text
    .replace(EDGES, '')
    .replace(WIDE_DOTS, '.')
    .replace(/\.$/, '')
    .replace(EDGES, '');

/** The registered name inside an alias, or null when `text` is not one. */
export const znsName = (text: string): string | null => {
  const match = cleaned(text).match(ZNS_ALIAS);
  return match ? match[1].toLowerCase() : null;
};

/** What the recipient field holds as a Zcash Name. */
export type TypedName =
  { kind: 'alias'; alias: string } | { kind: 'lookalike' } | { kind: 'none' };

/**
 * Reads the recipient field as a ZNS alias, a bare name read as `.zec`, or a
 * name with letters outside a–z that the field flags instead of looking up.
 */
export const parseTypedName = (text: string): TypedName => {
  const typed = cleaned(text);
  if (typed.length > 200 || /^zcash:/i.test(typed)) {
    return { kind: 'none' };
  }
  const alias = typed.match(ZNS_ALIAS);
  if (alias) {
    return { kind: 'alias', alias: typed.toLowerCase() };
  }
  if (BARE_NAME.test(typed) && !ADDRESS_PREFIX.test(typed)) {
    return { kind: 'alias', alias: `${typed.toLowerCase()}.zec` };
  }
  // A name with an invisible character between its letters is drawn as that
  // name, so it is flagged instead of falling through as an unknown text.
  const shown = typed.replace(INNER_HIDDEN, '');
  if (
    shown !== typed &&
    (ZNS_ALIAS.test(shown) ||
      ANY_SCRIPT_ALIAS.test(shown) ||
      ((BARE_NAME.test(shown) || ANY_SCRIPT_BARE.test(shown)) &&
        LATIN.test(shown) &&
        !ADDRESS_PREFIX.test(shown)))
  ) {
    return { kind: 'lookalike' };
  }
  if (
    NON_ASCII.test(typed) &&
    (ANY_SCRIPT_ALIAS.test(typed) ||
      (ANY_SCRIPT_BARE.test(typed) && LATIN.test(typed)))
  ) {
    return { kind: 'lookalike' };
  }
  return { kind: 'none' };
};

/**
 * True when two texts name the same registration: "pepe.zcash", "pepe.zec"
 * and "Pepe.zec" are one name.
 */
export const isSameZnsAlias = (a: string, b: string): boolean => {
  const name = znsName(a);
  return name !== null && name === znsName(b);
};

/** True when `text` reads as a ZNS alias, e.g. "alice.zcash" or "alice.zec". */
export const isZnsAlias = (text: string): boolean => znsName(text) !== null;

/** Where `query` sits in `name`, ignoring case, or undefined without a match. */
export const historyNameMatch = (
  name: string,
  query: string,
): { start: number; end: number } | undefined => {
  if (!query) {
    return undefined;
  }
  const start = name.toLowerCase().indexOf(query);
  return start < 0 ? undefined : { start, end: start + query.length };
};
