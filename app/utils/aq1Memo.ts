// The AQ1 memo format of the Ashyq Qor public fund, read the way the fund's
// ledger (core/memo.py) reads it:
//
//   AQ1|<slug>|<donor code>|<note>                          donation
//   AQ1|<slug>|OUT|[P<id>|]<receipt>                        spend
//   AQ1|<slug>|VOTE|P<id>|<donor code>|yes|no|<level>.<key> vote
//   AQ1|<slug>|PROP|P<id>|<sha256 hex>                      proposal anchor
//
// A donation whose note is `#<order> <amount> KZT` is a shop invoice from
// the cashier of the Unstoppable fork.
//
// A memo the ledger reads as `foreign` credits nobody.

const MEMO_MAX_BYTES = 512;
const PREFIX = 'AQ1';
const SEP = '|';
export const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CHECK_SYMBOLS = `${CROCKFORD}*~$=U`;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
const CODE = /^[0-9A-HJKMNP-TV-Z]{8}$/;
const PROPOSAL = /^[Pp]?([1-9][0-9]{0,8})$/;
const SPEND_REF = /^[Pp]([1-9][0-9]{0,8})[ \t]*\|[ \t]*([\s\S]*)$/;
const VOTE_KEY = /^([0-9]{1,3})\.([0-9A-HJKMNP-TV-Z]{16})$/;
const DIGEST = /^[0-9a-f]{64}$/;
const INVOICE = /^#([1-9][0-9]{0,8}) ([0-9]{1,12}(?:\.[0-9]{1,2})?) KZT$/;
const PY_SPACE =
  '\\t\\n\\v\\f\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const PY_STRIP = new RegExp(`^[${PY_SPACE}]+|[${PY_SPACE}]+$`, 'g');
const AQ1_START = /^[ \t]*aq1[ \t]*\|/i;

export type Aq1Memo =
  | { kind: 'donation'; slug: string; code: string; note: string }
  | { kind: 'spend'; slug: string; proposal?: number; receipt: string }
  | {
      kind: 'vote';
      slug: string;
      proposal: number;
      code: string;
      choice: 'yes' | 'no';
      level: number;
      key: string;
    }
  | { kind: 'anchor'; slug: string; proposal: number; digest: string }
  | { kind: 'foreign' }
  | { kind: 'empty' };

const FOREIGN: Aq1Memo = { kind: 'foreign' };

const pyStrip = (text: string) => text.replace(PY_STRIP, '');
const blankStrip = (text: string) => text.replace(/^[ \t]+|[ \t]+$/g, '');
const isAscii = (text: string) =>
  text.split('').every(c => c.charCodeAt(0) < 0x80);

/** `text` without its trailing NUL characters. */
const dropNuls = (text: string) => {
  let end = text.length;
  while (end > 0 && text.charCodeAt(end - 1) === 0) {
    end -= 1;
  }
  return text.slice(0, end);
};

/** The UTF-8 length of `text`, with a lone surrogate counted as 3 bytes. */
const utf8Bytes = (text: string) => {
  let bytes = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
};

/** Splits at most `max` times, the last part keeping the rest. */
const splitMax = (text: string, max: number) => {
  const parts = text.split(SEP);
  return parts.length > max + 1
    ? [...parts.slice(0, max), parts.slice(max).join(SEP)]
    : parts;
};

const checkSymbol = (body: string) => {
  let v = 0;
  for (const c of body) {
    v = v * 32 + CROCKFORD.indexOf(c);
  }
  return CHECK_SYMBOLS[v % 37];
};

/** An 8-character donor code, or 9 with a matching check symbol. */
export const donorCode = (raw: string): string | undefined => {
  const c = pyStrip(raw)
    .toUpperCase()
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
    .replace(/[- ]/g, '');
  if (c.length === 9 && CODE.test(c.slice(0, 8))) {
    return checkSymbol(c.slice(0, 8)) === c[8] ? c.slice(0, 8) : undefined;
  }
  return CODE.test(c) ? c : undefined;
};

const proposalId = (raw: string): number | undefined => {
  const m = PROPOSAL.exec(pyStrip(raw));
  return m ? Number(m[1]) : undefined;
};

const vote = (slug: string, rest: string): Aq1Memo => {
  const f = rest.split(SEP).map(blankStrip);
  if (!isAscii(rest) || f.length !== 4) {
    return FOREIGN;
  }
  const proposal = proposalId(f[0]);
  const code = donorCode(f[1]);
  const choice = f[2].toLowerCase();
  const key = VOTE_KEY.exec(f[3].toUpperCase());
  if (
    proposal === undefined ||
    code === undefined ||
    (choice !== 'yes' && choice !== 'no') ||
    !key
  ) {
    return FOREIGN;
  }
  return {
    kind: 'vote',
    slug,
    proposal,
    code,
    choice,
    level: Number(key[1]),
    key: key[2],
  };
};

const anchor = (slug: string, rest: string): Aq1Memo => {
  const f = rest.split(SEP).map(blankStrip);
  if (f.length !== 2 || !isAscii(rest) || !DIGEST.test(f[1])) {
    return FOREIGN;
  }
  const proposal = proposalId(f[0]);
  return proposal === undefined
    ? FOREIGN
    : { kind: 'anchor', slug, proposal, digest: f[1] };
};

/** Reads the text of one memo as the fund's ledger does. */
export const parseAq1Memo = (memo: string): Aq1Memo => {
  const raw = dropNuls(memo);
  const stripped = pyStrip(raw);
  if (!stripped) {
    return { kind: 'empty' };
  }
  if (utf8Bytes(raw) > MEMO_MAX_BYTES) {
    return FOREIGN;
  }
  const parts = splitMax(stripped, 3);
  if (
    parts.length < 3 ||
    !parts.slice(0, 3).every(isAscii) ||
    blankStrip(parts[0]).toUpperCase() !== PREFIX
  ) {
    return FOREIGN;
  }
  const slug = blankStrip(parts[1]).toLowerCase();
  const marker = blankStrip(parts[2]).toUpperCase();
  const text = parts.length === 4 ? pyStrip(parts[3]) : '';
  if (!SLUG.test(slug)) {
    return FOREIGN;
  }
  if (marker === 'OUT') {
    const ref = SPEND_REF.exec(text);
    return ref
      ? {
          kind: 'spend',
          slug,
          proposal: Number(ref[1]),
          receipt: pyStrip(ref[2]),
        }
      : { kind: 'spend', slug, receipt: text };
  }
  if (marker === 'VOTE') {
    return vote(slug, text);
  }
  if (marker === 'PROP') {
    return anchor(slug, text);
  }
  const code = donorCode(marker);
  return code === undefined
    ? FOREIGN
    : { kind: 'donation', slug, code, note: text };
};

export type Aq1Hint = 'none' | 'malformed' | 'reply-to';

/**
 * The hint for a typed memo that starts with "AQ1|": `malformed` when the
 * fund reads it as foreign, `reply-to` when only the memo sent with the
 * reply-to address reads as foreign.
 */
export const aq1HintFor = (typed: string, sent: string): Aq1Hint => {
  if (!AQ1_START.test(pyStrip(typed))) {
    return 'none';
  }
  if (parseAq1Memo(typed).kind === 'foreign') {
    return 'malformed';
  }
  return parseAq1Memo(sent).kind === 'foreign' ? 'reply-to' : 'none';
};

export type Aq1Entry =
  | { kind: 'donation' | 'vote'; slug: string; code: string }
  | {
      kind: 'invoice';
      slug: string;
      code: string;
      order: number;
      amount: string;
    }
  | { kind: 'spend'; slug: string; proposal?: number }
  | { kind: 'anchor'; slug: string; proposal: number };

export type Aq1Badge = Aq1Entry | { kind: 'none' };

const entryOf = (memo: Aq1Memo): Aq1Badge => {
  switch (memo.kind) {
    case 'donation': {
      const bill = INVOICE.exec(memo.note);
      return bill
        ? {
            kind: 'invoice',
            slug: memo.slug,
            code: memo.code,
            order: Number(bill[1]),
            amount: bill[2],
          }
        : { kind: 'donation', slug: memo.slug, code: memo.code };
    }
    case 'vote':
      return { kind: 'vote', slug: memo.slug, code: memo.code };
    case 'spend':
      return memo.proposal === undefined
        ? { kind: 'spend', slug: memo.slug }
        : { kind: 'spend', slug: memo.slug, proposal: memo.proposal };
    case 'anchor':
      return { kind: 'anchor', slug: memo.slug, proposal: memo.proposal };
    default:
      return { kind: 'none' };
  }
};

const INCOMING: ReadonlyArray<Aq1Badge['kind']> = [
  'donation',
  'vote',
  'invoice',
];
const OUTGOING: ReadonlyArray<Aq1Badge['kind']> = ['spend', 'anchor'];

/**
 * The first AQ1 entry among the memos of one transfer that the fund counts
 * in its direction: donations and votes arrive, spends and anchors leave.
 */
export const aq1BadgeFor = (
  memos: ReadonlyArray<string>,
  direction: 'in' | 'out',
): Aq1Badge => {
  const counted = direction === 'in' ? INCOMING : OUTGOING;
  for (const memo of memos) {
    const entry = entryOf(parseAq1Memo(memo));
    if (counted.includes(entry.kind)) {
      return entry;
    }
  }
  return { kind: 'none' };
};

/** The donation, vote or shop invoice a sent memo makes, with its code. */
export const aq1DonorOf = (
  sent: string,
): Extract<Aq1Badge, { code: string }> | { kind: 'none' } => {
  const entry = entryOf(parseAq1Memo(sent));
  return entry.kind === 'donation' ||
    entry.kind === 'vote' ||
    entry.kind === 'invoice'
    ? entry
    : { kind: 'none' };
};

export type Aq1Tag =
  | Aq1Badge
  | { kind: 'own-donation' | 'own-vote'; slug: string; code: string }
  | {
      kind: 'own-invoice';
      slug: string;
      code: string;
      order: number;
      amount: string;
    };

/**
 * The AQ1 tag of one transfer: the entry the fund counts in its direction,
 * else a donation or a vote that this wallet sent.
 */
export const aq1TagFor = (
  memos: ReadonlyArray<string>,
  direction: 'in' | 'out',
): Aq1Tag => {
  const counted = aq1BadgeFor(memos, direction);
  if (counted.kind !== 'none' || direction === 'in') {
    return counted;
  }
  for (const memo of memos) {
    const donor = aq1DonorOf(memo);
    if (donor.kind === 'invoice') {
      return { ...donor, kind: 'own-invoice' };
    }
    if (donor.kind !== 'none') {
      return {
        kind: donor.kind === 'donation' ? 'own-donation' : 'own-vote',
        slug: donor.slug,
        code: donor.code,
      };
    }
  }
  return { kind: 'none' };
};
