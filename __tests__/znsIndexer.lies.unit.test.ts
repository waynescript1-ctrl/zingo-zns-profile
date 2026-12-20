const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearRegistry, setLocalRegistry } from '@app/uris/znsRegistry';

const MAIN_A = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const MAIN_B = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lpppppppppppppppppppppppppp';
const TEST_A = 'utest1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqq';
const MAIN = ChainNameEnum.mainChainName;
const TEST = ChainNameEnum.testChainName;

const record = (address: unknown) => ({
  name: 'maria',
  address,
  txid: 'd'.repeat(64),
  height: 3_100_000,
  last_action: 'claim',
});

let forName: unknown = null;
let registry: unknown[] = [];

/** The indexer's JSON-RPC answer: the registry for an empty query, else `forName`. */
const answer = (body: string): string => {
  const { method, params } = JSON.parse(body);
  const result =
    method !== 'resolve'
      ? { events: [] }
      : params.query === ''
        ? registry.slice(params.offset, params.offset + params.limit)
        : forName;
  return JSON.stringify({ jsonrpc: '2.0', id: 1, result });
};

const fetchMock = jest.fn(async (_url: string, init: { body: string }) => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  headers: { get: () => 'application/json' },
  text: async () => answer(init.body),
  json: async () => JSON.parse(answer(init.body)),
}));
const realFetch = global.fetch;

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
  setLocalRegistry(false);
});

let sdkName: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearRegistry();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(false);
  forName = null;
  registry = [];
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
  mockMixnetHttp.mockImplementation(async (request: { body: string }) => ({
    kind: 'answered',
    status: 200,
    contentType: 'application/json',
    body: answer(request.body),
  }));
});

const refused = expect.objectContaining({ ok: false, reason: 'network' });

describe('The indexer answers two addresses for one name', () => {
  test('Tests that a list of two records for one name is refused as no answer when it comes in the open. The next lookup asks again.', async () => {
    sdkName.mockResolvedValue([record(MAIN_A), record(MAIN_B)] as never);
    await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual(refused);
    await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual(refused);
    expect(sdkName).toHaveBeenCalledTimes(2);
  });

  test('Tests that a record whose address field holds two addresses is refused when it comes in the open', async () => {
    sdkName.mockResolvedValue(record([MAIN_A, MAIN_B]) as never);
    await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual(refused);
  });

  test('Tests that a list of two records for one name is refused as no answer when it comes over Nym. Neither address is used.', async () => {
    setPrivateLookups(true);
    forName = [record(MAIN_A), record(MAIN_B)];
    await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual(refused);
    expect(sdkName).not.toHaveBeenCalled();
  });

  test('Tests that a record whose address field holds two addresses is refused when it comes over Nym', async () => {
    setPrivateLookups(true);
    forName = record([MAIN_A, MAIN_B]);
    await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual(refused);
  });

  test.each([
    ['the first', [record(MAIN_A), record(MAIN_B)]],
    ['the second', [record(MAIN_B), record(MAIN_A)]],
  ])(
    'Tests that a downloaded registry naming maria twice with other addresses gives no address for maria when Match names locally is on. Neither %s nor the other record wins.',
    async (_order, twice) => {
      setLocalRegistry(true);
      registry = [...twice, { ...record(MAIN_A), name: 'other' }];
      await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual(refused);
      await expect(resolveZnsName('other.zec', MAIN)).resolves.toEqual(
        expect.objectContaining({ ok: true, address: MAIN_A }),
      );
    },
  );

  test('Tests that a downloaded registry naming maria twice with the same address gives that address when Match names locally is on', async () => {
    setLocalRegistry(true);
    registry = [record(MAIN_A), record(MAIN_A)];
    await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: MAIN_A }),
    );
  });
});

describe('The indexer answers an address of the other network', () => {
  test.each([
    ['mainnet', MAIN, TEST_A],
    ['testnet', TEST, MAIN_A],
  ])(
    'Tests that an address of the other network is refused on %s when it comes in the open. The next lookup asks again.',
    async (_net, chain, address) => {
      sdkName.mockResolvedValue({ ...record(address), lastAction: 'claim' });
      await expect(resolveZnsName('maria.zec', chain)).resolves.toEqual(
        refused,
      );
      await resolveZnsName('maria.zec', chain);
      expect(sdkName).toHaveBeenCalledTimes(2);
    },
  );

  test.each([
    ['mainnet', MAIN, TEST_A],
    ['testnet', TEST, MAIN_A],
  ])(
    'Tests that an address of the other network is refused on %s when it comes over Nym',
    async (_net, chain, address) => {
      setPrivateLookups(true);
      forName = record(address);
      await expect(resolveZnsName('maria.zec', chain)).resolves.toEqual(
        refused,
      );
    },
  );

  test.each([
    ['mainnet', MAIN, TEST_A],
    ['testnet', TEST, MAIN_A],
  ])(
    'Tests that an address of the other network in the downloaded registry is refused on %s when Match names locally is on',
    async (_net, chain, address) => {
      setLocalRegistry(true);
      registry = [record(address)];
      await expect(resolveZnsName('maria.zec', chain)).resolves.toEqual(
        refused,
      );
    },
  );
});
