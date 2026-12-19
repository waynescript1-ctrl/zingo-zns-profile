/* eslint-disable no-bitwise */
/**
 * A seeded fuzz of zcash: requests that name two addresses, and of the
 * labels they carry: the same 5000 requests on every run.
 */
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
import { qrLabelClaim } from '@app/uris/qrLabel';
import { visibleForm } from '@app/uris/memoNames';

const SEED = 0x2add2026;
const COUNT = 5000;
const FIRST = 'u1firstaddress0000';
const SECOND = 'u1secondaddress111';
const HIDDEN = /[\p{Cf}\p{Cc}\p{Mn}\p{Me}\p{Z}\u115f\u1160\u3164\uffa0\u180e]/u;
const PLAIN_ALIAS = /^[a-z0-9]{1,62}\.(?:zcash|zec)$/;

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

const pick = <T>(rand: () => number, items: T[]): T =>
  items[Math.floor(rand() * items.length)];

const LABEL_BITS = [
  'alice',
  'bob',
  '.zec',
  '.zcash',
  '\u200b',
  '\u202e',
  '\u2066',
  '\u0301',
  '\u00ad',
  '\u0430',
  '\uff0e',
  '\u3002',
  ' ',
  '\n',
  SECOND,
];

const labelOf = (rand: () => number): string =>
  Array.from({ length: 1 + Math.floor(rand() * 6) }, () =>
    pick(rand, LABEL_BITS),
  ).join('');

const ADDRESS_NAMES = ['address', 'Address', 'ADDRESS', '%61ddress'];
const indexOf = (rand: () => number): string =>
  pick(rand, ['1', '2', '9', '42', '9999']);

/** The parameters that put a second payment into the request. */
const secondPayment = (
  rand: () => number,
): { host: string; pairs: string[] } => {
  const name = pick(rand, ADDRESS_NAMES);
  const index = indexOf(rand);
  const dot = pick(rand, ['.', '%2E', '%2e']);
  switch (Math.floor(rand() * 6)) {
    case 0:
      return { host: FIRST, pairs: [`${name}${dot}${index}=${SECOND}`] };
    case 1:
      return {
        host: '',
        pairs: [`address=${FIRST}`, `${name}${dot}${index}=${SECOND}`],
      };
    case 2:
      return { host: FIRST, pairs: [`${name}=${SECOND}`] };
    case 3:
      return {
        host: '',
        pairs: [`address=${FIRST}`, `${name}=${SECOND}`],
      };
    case 4:
      return {
        host: '',
        pairs: [
          `address${dot}${index}=${FIRST}`,
          `${name}${dot}${index === '1' ? '2' : '1'}=${SECOND}`,
        ],
      };
    default:
      return { host: FIRST, pairs: [`amount${dot}${index}=0.5`] };
  }
};

const requestOf = (rand: () => number): string => {
  const { host, pairs } = secondPayment(rand);
  const extras = [
    `label=${encodeURIComponent(labelOf(rand))}`,
    'amount=0.1',
    'message=thanks',
  ].filter(() => rand() < 0.5);
  const all = [...pairs, ...extras];
  for (let i = all.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const joiner = rand() < 0.1 ? '&&' : '&';
  return `zcash:${host}?${all.join(joiner)}`;
};

const corpus = (() => {
  const rand = prng(SEED);
  return Array.from({ length: COUNT }, () => ({
    uri: requestOf(rand),
    label: labelOf(rand),
  }));
})();

const server = remoteServer(
  'https://zec.rocks:443',
  ChainNameEnum.mainChainName,
);

describe('two-address request fuzz', () => {
  test('Tests that the corpus is the same on every run when the seed is fixed', () => {
    const rand = prng(SEED);
    expect(corpus).toHaveLength(COUNT);
    expect(corpus[0]).toEqual({ uri: requestOf(rand), label: labelOf(rand) });
  });

  test('Tests that parseZcashURI never throws and never returns a payment when a request names a second address or a second payment', async () => {
    const keys = new Set<string>();
    for (const { uri } of corpus) {
      const parsed = await parseZcashURI(uri, server);
      if (parsed.kind !== 'error') {
        throw new Error(`accepted: ${JSON.stringify(uri)}`);
      }
      expect(parsed).not.toHaveProperty('target');
      keys.add(parsed.errorKey);
    }
    expect([...keys].sort()).toEqual([
      'uris.duplicateparameter',
      'uris.multiple-payments',
    ]);
  });

  test('Tests that a label never claims a name with a hidden character and its look-alike form shows none when fed random labels', () => {
    const kinds = new Set<string>();
    for (const { label } of corpus) {
      const claim = qrLabelClaim(label);
      kinds.add(claim.kind);
      if (claim.kind === 'name') {
        expect(claim.alias).toMatch(PLAIN_ALIAS);
      }
      if (claim.kind === 'lookalike') {
        expect(HIDDEN.test(visibleForm(claim.label))).toBe(false);
      }
    }
    expect([...kinds].sort()).toEqual(['lookalike', 'name', 'none']);
  });
});
