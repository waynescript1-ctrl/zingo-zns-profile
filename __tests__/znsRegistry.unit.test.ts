const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import {
  clearZnsCache,
  resolveZnsName,
  znsAnsweredAt,
} from '@app/uris/resolveZnsName';
import {
  REGISTRY_MAX_PAGE_BYTES,
  REGISTRY_TTL_MS,
  REGISTRY_MAX_PAGES,
  REGISTRY_PAGE,
  clearRegistry,
  loadRegistry,
  registryAt,
  registryStatus,
  setLocalRegistry,
} from '@app/uris/znsRegistry';
import { watchConsole } from '../__mocks__/consoleQuiet';

watchConsole(['alice', 'bob.zcash', 'bob.zec']);

const A1 = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const A2 = 'u1lllllllllllllllllllllllllllllllllllllllllllllllllllllllll';

const record = (name: string, address: string, action = 'claim') => ({
  name,
  address,
  txid: 'a'.repeat(64),
  height: 3_000_000,
  last_action: action,
});

const body = (result: unknown) =>
  JSON.stringify({ jsonrpc: '2.0', id: 1, result });

/** Pages of `records` as the indexer serves them, by the offset in the request body. */
const pagesOf = (records: unknown[]) => (requestBody: string) => {
  const { params } = JSON.parse(requestBody);
  return body(records.slice(params.offset, params.offset + params.limit));
};

const fetchMock = jest.fn();
const realFetch = global.fetch;

const fetchServes = (serve: (requestBody: string) => string) =>
  fetchMock.mockImplementation(
    async (_url: string, init: { body: string }) => ({
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => serve(init.body),
    }),
  );

const mixnetServes = (serve: (requestBody: string) => string) =>
  mockMixnetHttp.mockImplementation(async (request: { body: string }) => ({
    kind: 'answered',
    status: 200,
    contentType: 'application/json',
    body: serve(request.body),
  }));

beforeAll(() => {
  global.fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(true);
  clearRegistry();
  clearZnsCache();
});

describe('the registry download', () => {
  test('Tests that the download asks page after page until a short page when the registry fills more than one. The registry is keyed by name and by address.', async () => {
    const records = [
      ...Array.from({ length: REGISTRY_PAGE }, (_, i) =>
        record(`name${i}`, A2),
      ),
      record('alice', A1),
    ];
    fetchServes(pagesOf(records));
    const outcome = await loadRegistry('mainnet', 'clearnet');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const offsets = fetchMock.mock.calls.map(
      ([, init]) => JSON.parse(init.body).params,
    );
    expect(offsets).toEqual([
      { query: '', limit: REGISTRY_PAGE, offset: 0 },
      { query: '', limit: REGISTRY_PAGE, offset: REGISTRY_PAGE },
    ]);
    expect(outcome.kind).toBe('registry');
    if (outcome.kind === 'registry') {
      expect(outcome.registry.count).toBe(REGISTRY_PAGE + 1);
      expect(outcome.registry.byName.get('alice')?.address).toBe(A1);
      expect(outcome.registry.byAddress.get(A1)).toEqual(['alice']);
      expect(outcome.registry.route).toBe('clearnet');
    }
  });

  test('Tests that the registry keeps the SHA-256 of the downloaded pages when the download ends. The settings screen shows it with the count.', async () => {
    const records = [record('alice', A1), record('bob', A2)];
    fetchServes(pagesOf(records));
    await loadRegistry('mainnet', 'clearnet');
    const expected = bytesToHex(
      sha256(utf8ToBytes(body(records.slice(0, REGISTRY_PAGE)))),
    );
    expect(registryStatus('mainnet', 'clearnet')).toEqual(
      expect.objectContaining({ kind: 'loaded', count: 2, sha256: expected }),
    );
  });

  test('Tests that the download fails as too large and keeps no registry when every allowed page is full.', async () => {
    fetchServes(() =>
      body(
        Array.from({ length: REGISTRY_PAGE }, (_, i) =>
          record(`n${Math.random().toString(36).slice(2)}${i}`, A2),
        ),
      ),
    );
    const outcome = await loadRegistry('mainnet', 'clearnet');
    expect(outcome).toEqual({ kind: 'failed', reason: 'too-large' });
    expect(fetchMock).toHaveBeenCalledTimes(REGISTRY_MAX_PAGES);
    expect(registryStatus('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'too-large',
    });
  });

  test('Tests that a page over 64 KB fails the download as too large when the mixnet cuts the answer at its limit', async () => {
    setPrivateLookups(true);
    mixnetServes(() => body([record('alice', A1)]).padEnd(64 * 1024 + 1, ' '));
    expect(await loadRegistry('mainnet', 'nym')).toEqual({
      kind: 'failed',
      reason: 'too-large',
    });
    expect(registryStatus('mainnet', 'nym')).toEqual({
      kind: 'failed',
      reason: 'too-large',
    });
    setPrivateLookups(false);
  });

  test('Tests that the download keeps every name when the last allowed page is short. 40 pages hold 3,999 names.', async () => {
    const records = Array.from(
      { length: REGISTRY_MAX_PAGES * REGISTRY_PAGE - 1 },
      (_, i) => record(`name${i}`, A2),
    );
    fetchServes(pagesOf(records));
    const outcome = await loadRegistry('mainnet', 'clearnet');
    expect(fetchMock).toHaveBeenCalledTimes(REGISTRY_MAX_PAGES);
    expect(outcome.kind).toBe('registry');
    if (outcome.kind === 'registry') {
      expect(outcome.registry.count).toBe(3999);
    }
  });

  test('Tests that the download fails as too large and asks no 41st page when the registry holds 4,000 names. A full last page cannot show the end.', async () => {
    const records = Array.from(
      { length: REGISTRY_MAX_PAGES * REGISTRY_PAGE },
      (_, i) => record(`name${i}`, A2),
    );
    fetchServes(pagesOf(records));
    expect(await loadRegistry('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'too-large',
    });
    expect(fetchMock).toHaveBeenCalledTimes(REGISTRY_MAX_PAGES);
    const offsets = fetchMock.mock.calls.map(
      ([, init]) => JSON.parse(init.body).params.offset,
    );
    expect(Math.max(...offsets)).toBe((REGISTRY_MAX_PAGES - 1) * REGISTRY_PAGE);
  });

  test('Tests that a page of exactly 64 KB is read when the indexer pads its answer to the limit', async () => {
    fetchServes(() =>
      body([record('alice', A1)]).padEnd(REGISTRY_MAX_PAGE_BYTES, ' '),
    );
    const outcome = await loadRegistry('mainnet', 'clearnet');
    expect(outcome.kind).toBe('registry');
    if (outcome.kind === 'registry') {
      expect(outcome.registry.byName.get('alice')?.address).toBe(A1);
    }
  });

  test('Tests that a page one byte over 64 KB fails the download as too large when it comes over clearnet. Nothing is kept.', async () => {
    fetchServes(() =>
      body([record('alice', A1)]).padEnd(REGISTRY_MAX_PAGE_BYTES + 1, ' '),
    );
    expect(await loadRegistry('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'too-large',
    });
    expect(registryStatus('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'too-large',
    });
  });

  test('Tests that a page of 64 K characters fails as too large when one of them takes two bytes. The cap counts bytes.', async () => {
    const page = `${body([record('alice', A1)]).padEnd(
      REGISTRY_MAX_PAGE_BYTES - 1,
      ' ',
    )}\u00e9`;
    expect(page.length).toBe(REGISTRY_MAX_PAGE_BYTES);
    fetchServes(() => page);
    expect(await loadRegistry('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'too-large',
    });
  });

  test('Tests that an answer that is not a JSON-RPC list fails the download when the indexer sends one. Nothing is kept.', async () => {
    fetchServes(() => 'not json');
    expect(await loadRegistry('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'network',
    });
    expect(registryStatus('mainnet', 'clearnet').kind).toBe('failed');
  });

  test('Tests that a download stops before its next page when the registry is cleared between pages. The second page is never asked.', async () => {
    const full = Array.from({ length: REGISTRY_PAGE + 1 }, (_, i) =>
      record(`n${i}`, A1),
    );
    fetchMock.mockImplementation(
      async (_url: string, init: { body: string }) => {
        clearRegistry();
        return {
          status: 200,
          headers: { get: () => 'application/json' },
          text: async () => pagesOf(full)(init.body),
        };
      },
    );
    expect(await loadRegistry('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'network',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(registryStatus('mainnet', 'clearnet')).toEqual({ kind: 'none' });
  });

  test('Tests that a JSON-RPC error in place of a page fails the download. Nothing is kept.', async () => {
    fetchServes(() =>
      JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -1 } }),
    );
    expect(await loadRegistry('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'network',
    });
    expect(registryStatus('mainnet', 'clearnet').kind).toBe('failed');
  });

  test('Tests that a page answered with a status other than 200 fails the download. Nothing is kept even when the body holds a list.', async () => {
    fetchMock.mockImplementation(
      async (_url: string, init: { body: string }) => ({
        status: 503,
        headers: { get: () => 'application/json' },
        text: async () => pagesOf([record('alice', A1)])(init.body),
      }),
    );
    expect(await loadRegistry('mainnet', 'clearnet')).toEqual({
      kind: 'failed',
      reason: 'network',
    });
    expect(registryStatus('mainnet', 'clearnet').kind).toBe('failed');
  });

  test('Tests that a registry younger than five minutes serves the next lookup when one is asked again. A fresh lookup downloads it again after a minute.', async () => {
    jest.useFakeTimers({
      now: 1_000_000,
      doNotFake: ['nextTick', 'setImmediate'],
    });
    fetchServes(pagesOf([record('alice', A1)]));
    await loadRegistry('mainnet', 'clearnet');
    await loadRegistry('mainnet', 'clearnet');
    await loadRegistry('mainnet', 'clearnet', { fresh: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    jest.setSystemTime(1_000_000 + 61_000);
    await loadRegistry('mainnet', 'clearnet');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await loadRegistry('mainnet', 'clearnet', { fresh: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('Tests that a failed download is not tried again for 30 s when History asks name after name. A fresh lookup before a payment tries again at once.', async () => {
    jest.useFakeTimers({
      now: 1_000_000,
      doNotFake: ['nextTick', 'setImmediate'],
    });
    fetchServes(() => 'not json');
    await loadRegistry('mainnet', 'clearnet');
    await loadRegistry('mainnet', 'clearnet');
    await loadRegistry('mainnet', 'clearnet');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await loadRegistry('mainnet', 'clearnet', { fresh: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    jest.setSystemTime(1_000_000 + 31_000);
    await loadRegistry('mainnet', 'clearnet');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test('Tests that a download that ends after the registry was cleared keeps nothing when the user turned local matching off meanwhile.', async () => {
    let release: () => void = () => {};
    fetchMock.mockImplementation(
      (_url: string, init: { body: string }) =>
        new Promise(resolve => {
          release = () =>
            resolve({
              status: 200,
              headers: { get: () => 'application/json' },
              text: async () => pagesOf([record('alice', A1)])(init.body),
            });
        }),
    );
    const asked = loadRegistry('mainnet', 'clearnet');
    await Promise.resolve();
    setLocalRegistry(false);
    release();
    await asked;
    expect(registryStatus('mainnet', 'clearnet')).toEqual({ kind: 'none' });
  });

  test('Tests that a download asks no further page when the registry is cleared midway. A switch to Nym or another wallet sends nothing more over the old route.', async () => {
    const records = Array.from({ length: REGISTRY_PAGE * 3 }, (_, i) =>
      record(`name${i}`, A2),
    );
    let pageServed: () => void = () => {};
    const served = new Promise<void>(resolve => {
      pageServed = resolve;
    });
    fetchMock.mockImplementation(
      async (_url: string, init: { body: string }) => {
        pageServed();
        return {
          status: 200,
          headers: { get: () => 'application/json' },
          text: async () => pagesOf(records)(init.body),
        };
      },
    );
    const asked = loadRegistry('mainnet', 'clearnet');
    await served;
    clearRegistry();
    await asked;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(registryStatus('mainnet', 'clearnet')).toEqual({ kind: 'none' });
  });

  test('Tests that a record whose name is not in its plain lowercase form is left out when the indexer sends one. A plain record of the same name wins whatever the order.', async () => {
    fetchServes(
      pagesOf([
        record('ALICE', A2),
        record('\u200balice', A2),
        record('alice', A1),
      ]),
    );
    const outcome = await loadRegistry('mainnet', 'clearnet');
    expect(outcome.kind).toBe('registry');
    if (outcome.kind === 'registry') {
      expect(outcome.registry.byName.get('alice')?.address).toBe(A1);
      expect(outcome.registry.count).toBe(1);
      expect(outcome.registry.byAddress.get(A2)).toBeUndefined();
    }
  });

  test('Tests that the registry is written to no store when it downloads. It lives in memory only.', async () => {
    fetchServes(pagesOf([record('alice', A1)]));
    await loadRegistry('mainnet', 'clearnet');
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });
});

describe('the download over Nym', () => {
  test('Tests that every page travels the mixnet and none reaches fetch when the route is Nym.', async () => {
    mixnetServes(pagesOf([record('alice', A1)]));
    const outcome = await loadRegistry('mainnet', 'nym');
    expect(outcome.kind).toBe('registry');
    expect(mockMixnetHttp).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
    if (outcome.kind === 'registry') {
      expect(outcome.registry.route).toBe('nym');
    }
  });

  test.each([
    ['fails', async () => ({ kind: 'failed', message: 'x' })],
    ['is missing', async () => ({ kind: 'unsupported' })],
    [
      'throws',
      async () => {
        throw new Error('x');
      },
    ],
  ])(
    'Tests that the download fails over the mixnet with no clearnet request when the native request %s.',
    async (_label, answer) => {
      mockMixnetHttp.mockImplementation(answer);
      const outcome = await loadRegistry('mainnet', 'nym');
      expect(outcome).toEqual({ kind: 'failed', reason: 'mixnet' });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(registryStatus('mainnet', 'nym')).toEqual({
        kind: 'failed',
        reason: 'mixnet',
      });
    },
  );
});

describe('A registry older than five minutes', () => {
  const START = 1_000_000;
  const LATER = START + REGISTRY_TTL_MS + 1_000;

  beforeEach(() => {
    jest.useFakeTimers({ now: START, doNotFake: ['nextTick', 'setImmediate'] });
  });

  test('Tests that a lookup downloads the registry again when the kept one is older than five minutes. The name resolves to the address of the new download.', async () => {
    fetchServes(pagesOf([record('alice', A1)]));
    expect(
      await resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).toEqual(expect.objectContaining({ ok: true, address: A1 }));
    jest.setSystemTime(LATER);
    fetchServes(pagesOf([record('alice', A2)]));
    expect(
      await resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).toEqual(expect.objectContaining({ ok: true, address: A2 }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('Tests that a lookup answers network and never the old address when the download after five minutes fails. The old registry is dropped.', async () => {
    fetchServes(pagesOf([record('alice', A1)]));
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    jest.setSystemTime(LATER);
    fetchServes(() => 'not json');
    expect(
      await resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).toEqual({ ok: false, reason: 'network' });
    expect(registryStatus('mainnet', 'clearnet').kind).toBe('failed');
  });

  test('Tests that the review shows no answer time for the name when the kept registry is older than five minutes. The time returns with the next download.', async () => {
    fetchServes(pagesOf([record('alice', A1)]));
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    expect(znsAnsweredAt('alice.zec', ChainNameEnum.mainChainName)).toBe(START);
    jest.setSystemTime(LATER);
    expect(registryAt('mainnet', 'clearnet')).toBeUndefined();
    expect(
      znsAnsweredAt('alice.zec', ChainNameEnum.mainChainName),
    ).toBeUndefined();
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    expect(znsAnsweredAt('alice.zec', ChainNameEnum.mainChainName)).toBe(LATER);
  });

  test('Tests that the review shows no answer time when local matching is on and the text is no name or the wallet is on regtest. A fresh registry is in memory.', async () => {
    fetchServes(pagesOf([record('alice', A1)]));
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    expect(
      znsAnsweredAt('alice.zec', ChainNameEnum.mainChainName),
    ).toBeDefined();
    expect(
      znsAnsweredAt('not a name', ChainNameEnum.mainChainName),
    ).toBeUndefined();
    expect(
      znsAnsweredAt('alice.zec', ChainNameEnum.regtestChainName),
    ).toBeUndefined();
  });

  test('Tests that a History name comes from a new download when the kept registry is older than five minutes. The old holder of the address is gone.', async () => {
    fetchServes(pagesOf([record('alice', A1)]));
    await loadRegistry('mainnet', 'clearnet');
    jest.setSystemTime(LATER);
    fetchServes(pagesOf([record('bob', A1)]));
    const outcome = await loadRegistry('mainnet', 'clearnet');
    expect(outcome.kind).toBe('registry');
    if (outcome.kind === 'registry') {
      expect(outcome.registry.byAddress.get(A1)).toEqual(['bob']);
      expect(outcome.registry.byName.has('alice')).toBe(false);
    }
  });
});
