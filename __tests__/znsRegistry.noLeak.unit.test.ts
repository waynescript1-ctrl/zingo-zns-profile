const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearHistoryNames, reverseZnsName } from '@app/uris/reverseZns';
import {
  REGISTRY_PAGE,
  clearRegistry,
  setLocalRegistry,
} from '@app/uris/znsRegistry';
import { ZNS_INDEXER } from '@app/uris/znsRpc';
import { watchConsole } from '../__mocks__/consoleQuiet';

watchConsole(['alice', 'bob']);

const MAIN = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const TEST = 'utest1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqq';

const record = (name: string, address: string) => ({
  name,
  address,
  txid: 'a'.repeat(64),
  height: 3_000_000,
  last_action: 'claim',
});

/** Pages of `records` as the indexer serves them, by the offset in the request body. */
const pageFor = (records: unknown[], requestBody: string) => {
  const { params } = JSON.parse(requestBody);
  return JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    result: records.slice(params.offset, params.offset + params.limit),
  });
};

/** One more record than a page, so each download asks two pages. */
const REGISTRY = [
  ...Array.from({ length: REGISTRY_PAGE }, (_, i) =>
    record(`filler${i}`, `u1filler${i}`),
  ),
  record('alice', MAIN),
  record('bob', TEST),
];

type Sent = { url: string; body: string };
let sent: Sent[] = [];

const fetchMock = jest.fn();
const realFetch = global.fetch;

beforeAll(() => {
  global.fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
});

beforeEach(() => {
  jest.clearAllMocks();
  sent = [];
  fetchMock.mockImplementation(async (url: string, init: { body: string }) => {
    sent.push({ url, body: init.body });
    return {
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => pageFor(REGISTRY, init.body),
    };
  });
  mockMixnetHttp.mockImplementation(
    async (request: { url: string; body: string }) => {
      sent.push({ url: request.url, body: request.body });
      return {
        kind: 'answered',
        status: 200,
        contentType: 'application/json',
        body: pageFor(REGISTRY, request.body),
      };
    },
  );
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(true);
  clearRegistry();
  clearZnsCache();
  clearHistoryNames();
});

afterEach(() => {
  setPrivateLookups(false);
  setLocalRegistry(false);
});

/** Every substring of `secret` at least `min` characters long. */
const piecesOf = (secret: string, min: number): string[] => {
  const pieces: string[] = [];
  for (let from = 0; from + min <= secret.length; from += 1) {
    for (let to = from + min; to <= secret.length; to += 1) {
      pieces.push(secret.slice(from, to));
    }
  }
  return pieces;
};

/** Asserts that every request is a bare registry page and holds no piece of a secret. */
const expectOnlyBarePages = (secrets: string[]) => {
  expect(sent.length).toBeGreaterThan(0);
  const pieces = [
    ...piecesOf('alice', 4),
    ...piecesOf('bob.zec', 3),
    ...secrets.flatMap(secret => piecesOf(secret, 8)),
  ];
  for (const { url, body } of sent) {
    expect(Object.values(ZNS_INDEXER)).toContain(url);
    const parsed = JSON.parse(body);
    expect(parsed).toEqual({
      jsonrpc: '2.0',
      id: 1,
      method: 'resolve',
      params: { query: '', limit: REGISTRY_PAGE, offset: expect.any(Number) },
    });
    expect(parsed.params.offset % REGISTRY_PAGE).toBe(0);
    for (const piece of pieces) {
      expect(url).not.toContain(piece);
      expect(body).not.toContain(piece);
    }
  }
};

describe.each([
  ['clearnet', false],
  ['Nym', true],
])('the registry download over %s', (_route, privately) => {
  test('Tests that no request carries the name, the address or any piece of them when local matching resolves names and reverse-looks addresses on mainnet and testnet.', async () => {
    setPrivateLookups(privately);

    expect(
      await resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).toEqual(expect.objectContaining({ ok: true, address: MAIN }));
    clearRegistry();
    expect(await reverseZnsName(MAIN, ChainNameEnum.mainChainName)).toEqual(
      expect.objectContaining({ kind: 'named', name: 'alice' }),
    );
    clearRegistry();
    expect(
      await resolveZnsName('bob.zec', ChainNameEnum.testChainName),
    ).toEqual(expect.objectContaining({ ok: true, address: TEST }));
    clearRegistry();
    expect(await reverseZnsName(TEST, ChainNameEnum.testChainName)).toEqual(
      expect.objectContaining({ kind: 'named', name: 'bob' }),
    );
    clearRegistry();
    expect(
      await resolveZnsName('nobody.zec', ChainNameEnum.mainChainName),
    ).toEqual({ ok: false, reason: 'not-found' });

    expect(sent).toHaveLength(10);
    expect(fetchMock).toHaveBeenCalledTimes(privately ? 0 : 10);
    expect(mockMixnetHttp).toHaveBeenCalledTimes(privately ? 10 : 0);
    expectOnlyBarePages([MAIN, TEST]);
    for (const { body } of sent) {
      expect(body).not.toContain('nobody');
    }
  });
});
