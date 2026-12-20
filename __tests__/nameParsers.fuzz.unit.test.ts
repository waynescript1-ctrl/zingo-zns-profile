/* eslint-disable no-bitwise */
/**
 * A seeded fuzz of the parsers that read untrusted names and requests: the
 * same 2000 strings on every run, so a failure is reproducible.
 */
import { Base64 } from 'js-base64';
import { ChainNameEnum, remoteServer } from '@app/AppState';

jest.mock('@app/utils', () => ({
  __esModule: true,
  default: {
    isValidAddress: jest.fn(async (address: string) => ({
      isValid: /^u1[a-z0-9]{10,}$/.test(address),
      shieldedOnlyUA: '',
      reach: 'payable',
    })),
    isValidOrchardOrSaplingAddress: jest.fn(async () => true),
  },
}));

import parseZcashURI from '@app/uris/parseZcashURI';
import { parseTypedName } from '@app/uris/znsName';
import { qrLabelClaim } from '@app/uris/qrLabel';
import { memoNameMentions } from '@app/uris/memoNames';

const SEED = 0x5eed2026;
const COUNT = 2000;
/** The only shape a name the app looks up may have. */
const PLAIN_ALIAS = /^[a-z0-9]{1,62}\.(?:zcash|zec)$/;
const ADDRESS = 'u1abcdefghijklmnop';
const ERROR_KEYS = [
  'uris.baduri',
  'uris.notvalid',
  'uris.notvalidparameter',
  'uris.notvalidvalue',
  'uris.duplicateparameter',
  'uris.memo-too-long',
  'uris.base64',
  'uris.amount',
  'uris.noparameter',
  'uris.noaddress',
  'uris.multiple-payments',
  'uris.memo-not-allowed',
  'uris.memo-hidden-text',
  'uris.name-not-address',
];
/** Format, bidi, zero-width and other invisible code points a name must never carry. */
const HIDDEN = /[\p{Cf}\p{Cc}\p{Mn}\p{Me}\p{Z}\u115f\u1160\u3164\uffa0\u180e]/u;

/** mulberry32: a small seeded generator. */
const prng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const POOLS: string[][] = [
  [...'abcdefghijklmnopqrstuvwxyz0123456789'],
  [...'ABCXYZ.-_'],
  ['.', '..', '\u3002', '\uff0e', '\uff61'],
  ['.zec', '.zcash', '.ZEC', '.zEc', 'xn--', 'xn--80ak6aa92e', '.com'],
  ['\u200b', '\u200c', '\u200d', '\u2060', '\ufeff', '\u00ad', '\u00a0'],
  ['\u202e', '\u202d', '\u2066', '\u2067', '\u2068', '\u2069', '\u200f'],
  ['\u0301', '\u0308', '\u20dd', '\u0335', '\u034f'],
  ['\u0430', '\u0435', '\u043e', '\u0440', '\u0441', '\u0456', '\u0391'],
  ['\u05d0', '\u0627', '\u0645', '\u0661'],
  ['\u2028', '\u2029', '\u3164', '\uffa0', '\u115f', '\u180e', '\t', '\n'],
  ['\uff41', '\u212a', '\u017f', '\u0131', '\u1e9e', '\ufb00'],
  ['\ud83d\ude00', '\ud83d', '\ude00', '\u0000', '%', '%zz', '%E0%A4%A'],
  ['zcash:', 'u1', 't1', 'zs', '?', '&', '=', '#'],
];

const randomString = (rand: () => number): string => {
  const shape = rand();
  if (shape < 0.03) {
    return '';
  }
  if (shape < 0.06) {
    return '.'.repeat(1 + Math.floor(rand() * 5));
  }
  const length =
    shape < 0.1 ? 200 + Math.floor(rand() * 2000) : Math.floor(rand() * 24);
  let text = '';
  for (let i = 0; i < length; i += 1) {
    const pool = POOLS[Math.floor(rand() * POOLS.length)];
    text += pool[Math.floor(rand() * pool.length)];
  }
  if (rand() < 0.3) {
    text += rand() < 0.5 ? '.zec' : '.zcash';
  }
  return text;
};

const strings = (() => {
  const rand = prng(SEED);
  return Array.from({ length: COUNT }, () => randomString(rand));
})();

/** Encodes text for a query value, keeping lone surrogates as raw bytes. */
const encode = (text: string): string => {
  try {
    return encodeURIComponent(text);
  } catch {
    return text;
  }
};

const uriOf = (text: string, i: number): string => {
  switch (i % 5) {
    case 0:
      return `zcash:${ADDRESS}?label=${encode(text)}`;
    case 1:
      return `zcash:${ADDRESS}?amount=0.1&label=${text}`;
    case 2:
      return `zcash:${ADDRESS}?memo=${Base64.encodeURI(text)}&label=${encode(text)}`;
    case 3:
      return `zcash:${text}`;
    default:
      return text;
  }
};

const server = remoteServer(
  'https://zec.rocks:443',
  ChainNameEnum.mainChainName,
);

describe('name parser fuzz', () => {
  test('Tests that the fuzz corpus is the same on every run when the seed is fixed', () => {
    expect(strings).toHaveLength(COUNT);
    expect(strings).toEqual(
      Array.from(
        { length: COUNT },
        (
          (rand: () => number) => () =>
            randomString(rand)
        )(prng(SEED)),
      ),
    );
    expect(strings.some(text => text === '')).toBe(true);
    expect(strings.some(text => text.length > 200)).toBe(true);
  });

  test('Tests that parseTypedName never throws and accepts only plain a-z and 0-9 names when fed random text', () => {
    const kinds = new Set<string>();
    for (const text of strings) {
      const typed = parseTypedName(text);
      kinds.add(typed.kind);
      expect(['alias', 'lookalike', 'none']).toContain(typed.kind);
      if (typed.kind === 'alias') {
        expect(typed.alias).toMatch(PLAIN_ALIAS);
        expect(HIDDEN.test(typed.alias)).toBe(false);
      }
    }
    expect([...kinds].sort()).toEqual(['alias', 'lookalike', 'none']);
  });

  test('Tests that qrLabelClaim never throws and claims only plain a-z and 0-9 names when fed random labels', () => {
    const claims = new Set<string>();
    for (const text of strings) {
      const claim = qrLabelClaim(text);
      claims.add(claim.kind);
      expect(['none', 'name', 'lookalike']).toContain(claim.kind);
      if (claim.kind === 'name') {
        expect(claim.alias).toMatch(PLAIN_ALIAS);
        expect(HIDDEN.test(claim.alias)).toBe(false);
      }
    }
    expect([...claims].sort()).toEqual(['lookalike', 'name', 'none']);
  });

  test('Tests that memoNameMentions never throws and shows every hidden character as a code point when fed random memos', () => {
    const kinds = new Set<string>();
    for (const text of strings) {
      const mentions = memoNameMentions(`hi ${text} bye`);
      expect(mentions.length).toBeLessThanOrEqual(3);
      for (const mention of mentions) {
        kinds.add(mention.kind);
        if (mention.kind === 'name') {
          expect(mention.alias).toMatch(PLAIN_ALIAS);
        } else {
          expect(/[\p{Cf}\p{Cc}\p{Mn}\p{Me}\p{Z}]/u.test(mention.text)).toBe(
            false,
          );
        }
      }
    }
    expect([...kinds].sort()).toEqual(['lookalike', 'name']);
  });

  test('Tests that parseZcashURI never throws and returns a documented result when fed random requests', async () => {
    let targets = 0;
    let memos = 0;
    for (const [i, text] of strings.entries()) {
      const parsed = await parseZcashURI(uriOf(text, i), server);
      if (parsed.kind === 'error') {
        expect(ERROR_KEYS).toContain(parsed.errorKey);
        expect(parsed).not.toHaveProperty('target');
        continue;
      }
      expect(parsed.kind).toBe('paymentTarget');
      targets += 1;
      const { target } = parsed;
      expect(target.address).toMatch(/^u1[a-z0-9]{10,}$/);
      if (target.amount !== undefined) {
        expect(Number.isFinite(target.amount)).toBe(true);
        expect(target.amount).toBeGreaterThanOrEqual(0);
        expect(target.amount).toBeLessThanOrEqual(21_000_000);
      }
      if (target.memoString !== undefined) {
        memos += 1;
        expect(target.memoString).not.toMatch(
          /[\u202a-\u202e\u2066-\u2069\u200b\u2060\ufeff\u2028\u2029]/,
        );
      }
      const claim = qrLabelClaim(target.label);
      if (claim.kind === 'name') {
        expect(claim.alias).toMatch(PLAIN_ALIAS);
      }
    }
    expect(targets).toBeGreaterThan(100);
    expect(memos).toBeGreaterThan(10);
  });
});

/**
 * Five more fixed seeds, 1000 strings each, and one more from the
 * FUZZ_SEED environment variable when it is set, for a longer local run.
 */
const EXTRA_SEEDS = [
  0x0badc0de, 0x13572468, 0x2468ace0, 0x7a3f91c5, 0xdeadbeef,
];
const EXTRA_COUNT = 1000;
const envSeed = Number(process.env.FUZZ_SEED);
const seeds = Number.isInteger(envSeed)
  ? [...EXTRA_SEEDS, envSeed]
  : EXTRA_SEEDS;
const INVISIBLE = /[\p{Cf}\p{Cc}\p{Mn}\p{Me}]/gu;

describe.each(seeds.map(seed => [seed.toString(16)]))(
  'name parser fuzz with seed 0x%s',
  hex => {
    const corpus = (() => {
      const rand = prng(parseInt(hex, 16));
      return Array.from({ length: EXTRA_COUNT }, () => {
        const text = randomString(rand);
        // Hide a name behind an invisible character in a share of the strings.
        return rand() < 0.2
          ? `ali${['\u200b', '\u202e', '\u0301', '\u00ad'][Math.floor(rand() * 4)]}ce${text.slice(0, 3)}.zec`
          : text;
      });
    })();

    test('Tests that the name readers never throw and look up only plain a-z and 0-9 names', () => {
      for (const text of corpus) {
        const typed = parseTypedName(text);
        if (typed.kind === 'alias') {
          expect(typed.alias).toMatch(PLAIN_ALIAS);
        }
        const claim = qrLabelClaim(text);
        if (claim.kind === 'name') {
          expect(claim.alias).toMatch(PLAIN_ALIAS);
        }
        for (const mention of memoNameMentions(`hi ${text} bye`)) {
          if (mention.kind === 'name') {
            expect(mention.alias).toMatch(PLAIN_ALIAS);
          }
        }
      }
    });

    test('Tests that a label which reads as a .zec or .zcash name once invisible characters are dropped never claims nothing', () => {
      for (const text of corpus) {
        const shown = text.replace(INVISIBLE, '');
        if (
          shown !== text &&
          /\.(?:zcash|zec)\.?$/i.test(shown.trim()) &&
          parseTypedName(shown).kind !== 'none'
        ) {
          expect(qrLabelClaim(text).kind).not.toBe('none');
        }
      }
    });

    test('Tests that parseZcashURI never throws and returns a documented result', async () => {
      for (const [i, text] of corpus.entries()) {
        const parsed = await parseZcashURI(uriOf(text, i), server);
        if (parsed.kind === 'error') {
          expect(ERROR_KEYS).toContain(parsed.errorKey);
          expect(parsed).not.toHaveProperty('target');
        } else {
          expect(parsed.target.address).toMatch(/^u1[a-z0-9]{10,}$/);
        }
      }
    });
  },
);
