/* eslint-disable no-bitwise */
/**
 * A seeded fuzz of typed names, Zcash.me profile text and zcash: requests
 * that carry a name: the same 10000 strings on every run.
 */
import { ChainNameEnum, remoteServer } from '@app/AppState';

jest.mock('@app/utils', () => ({
  __esModule: true,
  default: {
    isValidAddress: jest.fn(async (address: string, chain: string) => ({
      isValid: (chain === 'main'
        ? /^u1[a-z0-9]{10,}$/
        : /^utest1[a-z0-9]{10,}$/
      ).test(address),
      shieldedOnlyUA: '',
      reach: 'payable',
    })),
    isValidOrchardOrSaplingAddress: jest.fn(async () => true),
  },
}));

import parseZcashURI from '@app/uris/parseZcashURI';
import { cleaned, parseTypedName, znsName } from '@app/uris/znsName';
import { parseZcashMeProfile } from '@app/uris/zcashMeProfile';
import { linkSendState } from '@app/LoadedApp/linkSendState';

const SEED = 0x4a3e2026;
const COUNT = 10000;
const PLAIN_ALIAS = /^[a-z0-9]{1,62}\.(?:zcash|zec)$/;
const PLAIN_NAME = /^[a-z0-9]{1,62}$/;
const PRINTABLE_ASCII = /^[ -~]*$/;
const DRAWS_NOTHING = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u115f\u1160\u3164\uffa0]/u;
const MAINNET = 'u1mainnetaddress0000';
const TESTNET = 'utest1testnetaddress00';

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

const BITS = [
  'alice',
  'Bob',
  'z9',
  '1',
  '-',
  '_',
  '.',
  '.zec',
  '.zcash',
  '.ZEC',
  'u1',
  'utest1',
  'zcash:',
  'x'.repeat(70),
  ' ',
  '\t',
  '\n',
  '\u00a0',
  '\u3000',
  '\u00ad',
  '\u061c',
  '\u200b',
  '\u200c',
  '\u200d',
  '\u200e',
  '\u202e',
  '\u2060',
  '\u2063',
  '\u2066',
  '\u2069',
  '\u2028',
  '\ufeff',
  '\u0301',
  '\u{e0041}',
  '\u115f',
  '\u3164',
  '\uffa0',
  '\u0430',
  '\u03bf',
  '\u0131',
  '\uff41',
  '\uff0e',
  '\u3002',
  '\uff61',
  '\ud800',
  '\u{1f600}',
];

const corpus: string[] = (() => {
  const rand = prng(SEED);
  return Array.from({ length: COUNT }, () =>
    Array.from(
      { length: 1 + Math.floor(rand() * 8) },
      () => BITS[Math.floor(rand() * BITS.length)],
    ).join(''),
  );
})();

/** The text percent-encoded, with a lone surrogate sent as the bytes %ED%A0%80. */
const enc = (text: string): string =>
  text
    .split(
      /([\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff])/,
    )
    .map((part, i) => (i % 2 === 1 ? '%ED%A0%80' : encodeURIComponent(part)))
    .join('');

const mainnet = remoteServer(
  'https://zec.rocks:443',
  ChainNameEnum.mainChainName,
);
const testnet = remoteServer(
  'https://testnet.zec.rocks:443',
  ChainNameEnum.testChainName,
);

describe('typed name fuzz', () => {
  test('Tests that parseTypedName returns a plain lowercase alias only when the text between invisible edges is printable ASCII. It never throws.', () => {
    const bad = corpus.filter(text => {
      const typed = parseTypedName(text);
      return (
        typed.kind === 'alias' &&
        (!PLAIN_ALIAS.test(typed.alias) || !PRINTABLE_ASCII.test(cleaned(text)))
      );
    });
    expect(bad.map(text => JSON.stringify(text))).toEqual([]);
  });

  test('Tests that znsName returns only a plain name, and parseTypedName reads the same text as an alias of it', () => {
    const bad = corpus.filter(text => {
      const name = znsName(text);
      if (name === null) {
        return false;
      }
      const typed = parseTypedName(text);
      return (
        !PLAIN_NAME.test(name) ||
        typed.kind !== 'alias' ||
        znsName(typed.alias) !== name
      );
    });
    expect(bad.map(text => JSON.stringify(text))).toEqual([]);
  });

  test('Tests that the fuzz reaches aliases, look-alikes and non-names when the corpus is fixed', () => {
    const kinds = new Set(corpus.map(text => parseTypedName(text).kind));
    expect([...kinds].sort()).toEqual(['alias', 'lookalike', 'none']);
  });
});

describe('Zcash.me profile text fuzz', () => {
  test('Tests that no shown profile field keeps a character that draws nothing when display names and link texts come from the corpus', () => {
    const bad = corpus.filter((text, i) => {
      const found = parseZcashMeProfile(
        {
          username: 'alice',
          display_name: text,
          address: 'u1pay',
          address_verified: true,
          links: [
            {
              platform: corpus[(i + 1) % COUNT],
              label: corpus[(i + 2) % COUNT],
              url: 'https://x.com/a',
            },
          ],
        },
        'alice',
      );
      if (found.kind !== 'profile') {
        return true;
      }
      const { displayName, links } = found.profile;
      return [
        displayName ?? '',
        ...links.flatMap(l => [l.platform, l.label]),
      ].some(field => DRAWS_NOTHING.test(field));
    });
    expect(bad.map(text => JSON.stringify(text))).toEqual([]);
  });
});

describe('zcash: request fuzz', () => {
  test('Tests that a request keeps its own address as the recipient and Send gets no ZNS name from it when its label and message hold names from the corpus. It never throws.', async () => {
    const bad: string[] = [];
    let accepted = 0;
    for (let i = 0; i < COUNT; i += 1) {
      const uri = `zcash:${MAINNET}?amount=0.1&label=${enc(corpus[i])}&message=${enc(
        corpus[(i + 7) % COUNT],
      )}`;
      const parsed = await parseZcashURI(uri, mainnet);
      if (parsed.kind !== 'paymentTarget') {
        continue;
      }
      accepted += 1;
      const state = linkSendState(parsed.target);
      if (
        parsed.target.address !== MAINNET ||
        state.toaddr.to !== MAINNET ||
        state.toaddr.znsAlias
      ) {
        bad.push(uri);
      }
    }
    expect(bad).toEqual([]);
    expect(accepted).toBeGreaterThan(COUNT / 10);
  });

  test('Tests that a request whose address is a name from the corpus is refused', async () => {
    const bad: string[] = [];
    for (const text of corpus.slice(0, 2000)) {
      const parsed = await parseZcashURI(
        `zcash:${enc(text)}?amount=0.1`,
        mainnet,
      );
      if (parsed.kind === 'paymentTarget') {
        bad.push(text);
      }
    }
    expect(bad.map(text => JSON.stringify(text))).toEqual([]);
  });

  test('Tests that a request is refused when its address belongs to the other network, in both directions', async () => {
    const onMain = await parseZcashURI(`zcash:${TESTNET}?amount=0.1`, mainnet);
    const onTest = await parseZcashURI(`zcash:${MAINNET}?amount=0.1`, testnet);
    expect(onMain.kind).toBe('error');
    expect(onTest.kind).toBe('error');
    expect(
      (await parseZcashURI(`zcash:${TESTNET}?amount=0.1`, testnet)).kind,
    ).toBe('paymentTarget');
  });
});
