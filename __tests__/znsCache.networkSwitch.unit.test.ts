const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import {
  clearZnsCache,
  resolveZnsName,
  znsAnsweredAt,
} from '@app/uris/resolveZnsName';
import {
  clearHistoryNames,
  historyNameOf,
  rememberHistoryName,
} from '@app/uris/reverseZns';
import { clearRegistry, setLocalRegistry } from '@app/uris/znsRegistry';

const MAIN_ADDRESS =
  'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const TEST_ADDRESS =
  'utest1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqq';
const MAIN = ChainNameEnum.mainChainName;
const TEST = ChainNameEnum.testChainName;
type Chain = typeof MAIN | typeof TEST;

const record = (address: string) => ({
  name: 'zooko',
  address,
  txid: 'b'.repeat(64),
  height: 3_100_000,
  last_action: 'claim',
});

/** Each indexer holds zooko on its own network. */
const indexer = (url: string, requestBody: string): string => {
  const { method, params } = JSON.parse(requestBody);
  const registry = [
    record(url.includes('zns-testnet') ? TEST_ADDRESS : MAIN_ADDRESS),
  ];
  const result =
    method === 'resolve' && params.query === ''
      ? registry.slice(params.offset, params.offset + params.limit)
      : method === 'resolve'
        ? (registry.find(r => r.name === params.query) ?? null)
        : { events: [] };
  return JSON.stringify({ jsonrpc: '2.0', id: 1, result });
};

const fetchMock = jest.fn(async (url: string, init: { body: string }) => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  headers: { get: () => 'application/json' },
  text: async () => indexer(url, init.body),
  json: async () => JSON.parse(indexer(url, init.body)),
}));
const realFetch = global.fetch;

let sdkName: jest.SpyInstance;

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
  setLocalRegistry(false);
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearHistoryNames();
  clearRegistry();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(false);
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
});

const addressOn = (chain: Chain) =>
  chain === MAIN ? MAIN_ADDRESS : TEST_ADDRESS;

const sdkAnswer = (address: string) =>
  ({
    name: 'zooko',
    address,
    txid: 'b'.repeat(64),
    height: 3_100_000,
    lastAction: 'claim',
  }) as never;

describe.each([
  ['mainnet to testnet', MAIN, TEST],
  ['testnet to mainnet', TEST, MAIN],
] as [string, Chain, Chain][])('a switch from %s', (_name, first, second) => {
  test('Tests that the answer and its time on the first network are not used on the second when the name is asked there', async () => {
    sdkName
      .mockResolvedValueOnce(sdkAnswer(addressOn(first)))
      .mockResolvedValueOnce(sdkAnswer(addressOn(second)));
    await expect(resolveZnsName('zooko.zcash', first)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: addressOn(first) }),
    );
    expect(znsAnsweredAt('zooko.zcash', first)).toBeDefined();
    expect(znsAnsweredAt('zooko.zcash', second)).toBeUndefined();
    await expect(resolveZnsName('zooko.zcash', second)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: addressOn(second) }),
    );
    expect(sdkName).toHaveBeenCalledTimes(2);
  });

  test('Tests that an answer for the first network that lands after the wallet moved to the second never answers a lookup there. The second network keeps its own address.', async () => {
    let land: (value: never) => void = () => undefined;
    sdkName
      .mockImplementationOnce(
        () =>
          new Promise<never>(resolve => {
            land = resolve;
          }),
      )
      .mockResolvedValueOnce(sdkAnswer(addressOn(second)));
    const late = resolveZnsName('zooko.zcash', first);
    clearZnsCache();
    await expect(resolveZnsName('zooko.zcash', second)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: addressOn(second) }),
    );
    land(sdkAnswer(addressOn(first)));
    await expect(late).resolves.toEqual(
      expect.objectContaining({ ok: true, address: addressOn(first) }),
    );
    await expect(resolveZnsName('zooko.zcash', second)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: addressOn(second) }),
    );
    expect(sdkName).toHaveBeenCalledTimes(2);
  });

  test('Tests that the registry downloaded for the first network is not used on the second when Match names locally is on', async () => {
    setLocalRegistry(true);
    await expect(resolveZnsName('zooko.zcash', first)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: addressOn(first) }),
    );
    expect(znsAnsweredAt('zooko.zcash', second)).toBeUndefined();
    const before = fetchMock.mock.calls.length;
    await expect(resolveZnsName('zooko.zcash', second)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: addressOn(second) }),
    );
    const secondUrls = fetchMock.mock.calls.slice(before).map(([url]) => url);
    expect(secondUrls.length).toBeGreaterThan(0);
    expect(
      secondUrls.every(url =>
        url.includes(second === MAIN ? 'zns-mainnet' : 'zns-testnet'),
      ),
    ).toBe(true);
    expect(sdkName).not.toHaveBeenCalled();
  });

  test('Tests that a History name learned on the first network is not shown on the second for the same address', () => {
    rememberHistoryName(first, MAIN_ADDRESS, { kind: 'named', name: 'zooko' });
    expect(historyNameOf(first, MAIN_ADDRESS)).toEqual({
      kind: 'named',
      name: 'zooko',
    });
    expect(historyNameOf(second, MAIN_ADDRESS)).toBeUndefined();
  });
});
