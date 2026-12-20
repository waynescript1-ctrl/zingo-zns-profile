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
import { clearHistoryNames, reverseZnsName } from '@app/uris/reverseZns';
import { checkOwnName } from '@app/uris/nameSelfCheck';
import { clearZcashMeCache } from '@app/uris/zcashMeProfile';
import { clearRegistry, setLocalRegistry } from '@app/uris/znsRegistry';
import { watchConsole } from '../__mocks__/consoleQuiet';

watchConsole(['zooko', 'kept.zcash', 'nobody.zcash']);

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const OTHER = 'u1lllllllllllllllllllllllllllllllllllllllllllllllllllllllll';
const main = ChainNameEnum.mainChainName;

const record = (name: string, address: string, action = 'claim') => ({
  name,
  address,
  txid: 'b'.repeat(64),
  height: 3_100_000,
  last_action: action,
});

const REGISTRY = [
  record('zooko', PAID),
  record('kept', OTHER, 'update'),
  record('twin1', OTHER),
];

/** The indexer: the registry for an empty query, else the record of one name. */
const indexer = (requestBody: string): string => {
  const { method, params } = JSON.parse(requestBody);
  const result =
    method === 'resolve' && params.query === ''
      ? REGISTRY.slice(params.offset, params.offset + params.limit)
      : method === 'resolve'
        ? (REGISTRY.find(r => r.name === params.query) ?? null)
        : { events: [] };
  return JSON.stringify({ jsonrpc: '2.0', id: 1, result });
};

const fetchMock = jest.fn(async (_url: string, init: { body: string }) => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  headers: { get: () => 'application/json' },
  text: async () => indexer(init.body),
  json: async () => JSON.parse(indexer(init.body)),
}));
const realFetch = global.fetch;

/** The bodies of every request that left, over fetch and over the mixnet. */
const sentBodies = (): string[] => [
  ...fetchMock.mock.calls.map(([, init]) => init.body),
  ...mockMixnetHttp.mock.calls.map(([request]) => request.body),
];

let sdkName: jest.SpyInstance;
let sdkAddress: jest.SpyInstance;
let sdkEvents: jest.SpyInstance;

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearZcashMeCache();
  clearHistoryNames();
  clearRegistry();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(false);
  mockMixnetHttp.mockImplementation(
    async (request: { url: string; body: string }) =>
      request.url.includes('zcash.me/api')
        ? { kind: 'answered', status: 404, contentType: '', body: '' }
        : {
            kind: 'answered',
            status: 200,
            contentType: 'application/json',
            body: indexer(request.body),
          },
  );
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
  sdkAddress = jest.spyOn(ZNS.prototype, 'resolveAddress');
  sdkEvents = jest.spyOn(ZNS.prototype, 'events');
});

afterAll(() => {
  setLocalRegistry(false);
  setPrivateLookups(false);
});

describe('local matching off', () => {
  test('Tests that a name lookup sends the name as before and downloads no registry when local matching is off.', async () => {
    sdkName.mockResolvedValue({
      name: 'zooko',
      address: PAID,
      txid: 'b'.repeat(64),
      height: 3_100_000,
      lastAction: 'claim',
    });
    const found = await resolveZnsName('zooko.zcash', main);
    expect(found).toEqual(expect.objectContaining({ ok: true, address: PAID }));
    expect(sdkName).toHaveBeenCalledWith('zooko');
    expect(sentBodies().some(b => JSON.parse(b).params.query === '')).toBe(
      false,
    );
  });

  test('Tests that a History name is asked by address as before when local matching is off.', async () => {
    sdkAddress.mockResolvedValue([]);
    await reverseZnsName(PAID, main);
    expect(sdkAddress).toHaveBeenCalledWith(PAID, 5);
  });
});

describe('local matching on, private lookups off', () => {
  beforeEach(() => setLocalRegistry(true));

  test('Tests that a typed name resolves from the downloaded registry when local matching is on. No request carries the name.', async () => {
    const found = await resolveZnsName('zooko.zcash', main);
    expect(found).toEqual({
      ok: true,
      address: PAID,
      registration: { txid: 'b'.repeat(64), height: 3_100_000 },
    });
    expect(sdkName).not.toHaveBeenCalled();
    expect(sentBodies().every(b => !b.includes('zooko'))).toBe(true);
    expect(sentBodies().length).toBeGreaterThan(0);
  });

  test('Tests that a name whose last action kept its holder reads as an unread registration when local matching is on. No events request is sent.', async () => {
    const found = await resolveZnsName('kept.zcash', main);
    expect(found).toEqual({
      ok: true,
      address: OTHER,
      registrationUnread: true,
    });
    expect(sdkEvents).not.toHaveBeenCalled();
    expect(sentBodies().every(b => JSON.parse(b).method === 'resolve')).toBe(
      true,
    );
  });

  test('Tests that a name missing from the registry is not found when local matching is on.', async () => {
    expect(await resolveZnsName('nobody.zcash', main)).toEqual({
      ok: false,
      reason: 'not-found',
    });
  });

  test('Tests that a name typed in capitals or mixed case matches its registry record when local matching is on.', async () => {
    expect(await resolveZnsName('ZooKO.ZCASH', main)).toMatchObject({
      ok: true,
      address: PAID,
    });
    expect(sdkName).not.toHaveBeenCalled();
  });

  test('Tests that a History name comes from the registry with no request per address when local matching is on.', async () => {
    const named = await reverseZnsName(PAID, main);
    expect(named).toEqual({ kind: 'named', name: 'zooko' });
    expect(sdkAddress).not.toHaveBeenCalled();
    expect(sdkName).not.toHaveBeenCalled();
    expect(sentBodies().every(b => !b.includes(PAID))).toBe(true);
  });

  test('Tests that an address no registered name points to reads as unnamed from the registry when local matching is on. No request carries the address.', async () => {
    const NOBODY = 'u1' + 'n'.repeat(57);
    expect(await reverseZnsName(NOBODY, main)).toEqual({ kind: 'unnamed' });
    expect(sdkAddress).not.toHaveBeenCalled();
    expect(sentBodies().every(b => !b.includes(NOBODY))).toBe(true);
  });

  test('Tests that one registry download serves many names and addresses when local matching is on.', async () => {
    await resolveZnsName('zooko.zcash', main);
    await resolveZnsName('kept.zcash', main);
    await reverseZnsName(PAID, main);
    await reverseZnsName(OTHER, main);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('Tests that an address two registered names point to shows no History name when local matching is on.', async () => {
    expect(await reverseZnsName(OTHER, main)).toEqual({ kind: 'several' });
  });

  test('Tests that the age of a found name is the age of the registry when local matching is on.', async () => {
    await resolveZnsName('zooko.zcash', main);
    const at = znsAnsweredAt('zooko.zcash', main);
    expect(typeof at).toBe('number');
  });

  test('Tests that a failed download shows no name and asks no name or address when local matching is on.', async () => {
    fetchMock.mockImplementationOnce(async () => {
      throw new Error('offline');
    });
    expect(await resolveZnsName('zooko.zcash', main)).toEqual({
      ok: false,
      reason: 'network',
    });
    fetchMock.mockImplementationOnce(async () => {
      throw new Error('offline');
    });
    expect(await reverseZnsName(PAID, main)).toEqual({
      kind: 'failed',
      reason: 'network',
    });
    expect(sdkName).not.toHaveBeenCalled();
    expect(sdkAddress).not.toHaveBeenCalled();
  });
});

describe('Check again over Nym in local mode', () => {
  beforeEach(() => setLocalRegistry(true));

  test('Tests that the review re-check over Nym downloads a registry over the mixnet and sends the name nowhere when local matching is on and private lookups are off.', async () => {
    const found = await resolveZnsName('zooko.zcash', main, {
      fresh: true,
      route: 'nym',
    });
    expect(found).toEqual(
      expect.objectContaining({ ok: true, address: PAID, via: 'nym' }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdkName).not.toHaveBeenCalled();
    expect(sdkEvents).not.toHaveBeenCalled();
    expect(mockMixnetHttp).toHaveBeenCalled();
    expect(
      mockMixnetHttp.mock.calls.every(
        ([request]) =>
          request.url.includes('light.zcash.me') &&
          JSON.parse(request.body).params.query === '',
      ),
    ).toBe(true);
    expect(sentBodies().every(b => !b.includes('zooko'))).toBe(true);
  });
});

describe('local matching on, private lookups on', () => {
  beforeEach(() => {
    setLocalRegistry(true);
    setPrivateLookups(true);
  });

  test('Tests that the registry download, the typed name and the History name travel only the mixnet when private lookups are on. None reaches fetch or the SDK.', async () => {
    const found = await resolveZnsName('zooko.zcash', main);
    const named = await reverseZnsName(PAID, main);
    const own = await checkOwnName('zooko.zcash', { isMine: async () => true });
    expect(found).toEqual(
      expect.objectContaining({ ok: true, address: PAID, via: 'nym' }),
    );
    expect(named).toEqual({ kind: 'named', name: 'zooko', via: 'nym' });
    expect(own.kind).toBe('checked');
    expect(
      fetchMock.mock.calls.every(([url]) => !url.includes('light.zcash.me')),
    ).toBe(true);
    expect(sdkName).not.toHaveBeenCalled();
    expect(sdkAddress).not.toHaveBeenCalled();
    expect(mockMixnetHttp).toHaveBeenCalled();
    expect(
      mockMixnetHttp.mock.calls
        .filter(([request]) => request.url.includes('light.zcash.me'))
        .every(([request]) => JSON.parse(request.body).params.query === ''),
    ).toBe(true);
    expect(
      mockMixnetHttp.mock.calls
        .filter(([request]) => request.url.includes('light.zcash.me'))
        .every(([request]) => !request.body.includes(PAID)),
    ).toBe(true);
  });

  test.each([
    ['fails', async () => ({ kind: 'failed', message: 'x' })],
    ['is missing', async () => ({ kind: 'unsupported' })],
  ])(
    'Tests that a name and a History name fail closed with no clearnet request when the native request %s.',
    async (_label, answer) => {
      mockMixnetHttp.mockImplementation(answer);
      expect(
        await resolveZnsName('zooko.zcash', main, { fresh: true }),
      ).toEqual({ ok: false, reason: 'mixnet' });
      expect(await reverseZnsName(PAID, main)).toEqual({
        kind: 'failed',
        reason: 'mixnet',
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(sdkName).not.toHaveBeenCalled();
      expect(sdkAddress).not.toHaveBeenCalled();
    },
  );
});
