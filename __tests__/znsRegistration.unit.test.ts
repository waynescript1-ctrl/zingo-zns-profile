import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import type { LookupRequest, LookupTransport } from '@app/uris/lookupTransport';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import {
  holdOf,
  parseZnsEvents,
  parseZnsResolve,
  registrationInEvents,
  znsEventsRequest,
} from '@app/uris/znsRpc';

const CLAIM_TX = 'a'.repeat(64);
const UPDATE_TX = 'b'.repeat(64);
const RECLAIM_TX = 'c'.repeat(64);

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  contentLength: 0,
  body: JSON.stringify(body),
});

const record = (action: string, txid: string, height: number) => ({
  name: 'zecsy',
  address: 'u1now',
  txid,
  height,
  last_action: action,
  expires_at: 'none',
});

const event = (id: number, action: string, txid: string, height: number) => ({
  id,
  name: 'zecsy',
  action,
  txid,
  height,
});

/** A mixnet transport that answers `resolve` with `resolved` and `events` with `events`. */
const nymIndexer = (resolved: unknown, events: unknown) => {
  const asked: string[] = [];
  const transport: LookupTransport = {
    route: 'nym',
    send: jest.fn(async (request: LookupRequest) => {
      const method: string = JSON.parse(request.body ?? '{}').method;
      asked.push(method);
      return {
        kind: 'answered' as const,
        route: 'nym' as const,
        response: json({
          result: method === 'events' ? { events } : resolved,
        }),
      };
    }),
  };
  return { transport, asked };
};

const clearnetSpy: LookupTransport = {
  route: 'clearnet',
  send: jest.fn(async () => ({
    kind: 'failed' as const,
    route: 'clearnet' as const,
    reason: 'network' as const,
  })),
};

afterEach(() => {
  jest.restoreAllMocks();
  clearZnsCache();
  setPrivateLookups(false);
  setLookupTransports();
});

describe('holdOf', () => {
  test('Tests that a record starts a registration with its txid and height when its action hands the name to a holder. The live indexer writes the action in lower case and the SDK types in upper case.', () => {
    for (const action of ['claim', 'CLAIM', 'sale', 'BUY']) {
      expect(holdOf(record(action, CLAIM_TX, 7))).toEqual({
        kind: 'start',
        registration: { txid: CLAIM_TX, height: 7 },
      });
    }
  });

  test('Tests that a record keeps the holder when its action is an update, a listing or a delisting', () => {
    for (const action of ['update', 'LIST', 'delist']) {
      expect(holdOf(record(action, UPDATE_TX, 9))).toEqual({ kind: 'kept' });
    }
  });

  test('Tests that a record reads as an unknown hold when its action is one Zingo does not know', () => {
    expect(holdOf(record('transmogrify', CLAIM_TX, 7))).toEqual({
      kind: 'unknown',
    });
  });

  test('Tests that a record reads as no hold when it lacks a full txid or a whole height', () => {
    expect(holdOf(record('claim', 'abc', 7))).toBeUndefined();
    expect(holdOf(record('claim', CLAIM_TX, 7.5))).toBeUndefined();
    expect(holdOf({ address: 'u1now' })).toBeUndefined();
  });

  test.each([
    ['null', null],
    ['a string', 'claim'],
    ['a number', 7],
  ])('Tests that a record that is %s reads as no hold', (_label, raw) => {
    expect(holdOf(raw)).toBeUndefined();
  });
});

describe('registrationInEvents', () => {
  test('Tests that the latest registration wins when the name was registered twice and updated in between', () => {
    expect(
      registrationInEvents([
        event(3, 'update', UPDATE_TX, 30),
        event(2, 'claim', RECLAIM_TX, 20),
        event(1, 'claim', CLAIM_TX, 10),
      ]),
    ).toEqual({ txid: RECLAIM_TX, height: 20 });
  });

  test('Tests that a page reads as no registration when an unknown action is as late as the latest registration', () => {
    expect(
      registrationInEvents([
        event(2, 'transmogrify', UPDATE_TX, 20),
        event(1, 'claim', CLAIM_TX, 10),
      ]),
    ).toBeUndefined();
    expect(
      registrationInEvents([
        event(2, 'claim', RECLAIM_TX, 20),
        event(1, 'transmogrify', UPDATE_TX, 10),
      ]),
    ).toEqual({ txid: RECLAIM_TX, height: 20 });
  });

  test('Tests that a page reads as no registration when a later event names an action without a full txid', () => {
    expect(
      registrationInEvents([
        { id: 2, name: 'zecsy', action: 'claim', height: 20 },
        event(1, 'claim', CLAIM_TX, 10),
      ]),
    ).toBeUndefined();
  });

  test('Tests that the event with the higher id wins when two registrations share a height. An event with no id counts as id 0.', () => {
    expect(
      registrationInEvents([
        event(4, 'claim', RECLAIM_TX, 20),
        event(5, 'buy', CLAIM_TX, 20),
      ]),
    ).toEqual({ txid: CLAIM_TX, height: 20 });
    expect(
      registrationInEvents([
        event(1, 'claim', RECLAIM_TX, 20),
        { name: 'zecsy', action: 'buy', txid: CLAIM_TX, height: 20 },
      ]),
    ).toEqual({ txid: RECLAIM_TX, height: 20 });
  });

  test('Tests that a page reads as no registration when it holds updates only', () => {
    expect(
      registrationInEvents([event(3, 'update', UPDATE_TX, 30)]),
    ).toBeUndefined();
    expect(registrationInEvents('nope')).toBeUndefined();
  });
});

describe('the indexer protocol', () => {
  test('Tests that the events request carries the bare name and a page of 50 when it is built', () => {
    expect(JSON.parse(znsEventsRequest('mainnet', 'zecsy').body ?? '')).toEqual(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'events',
        params: { name: 'zecsy', limit: 50 },
      },
    );
  });

  test('Tests that a resolve answer carries the hold of its record when the record names one', () => {
    expect(
      parseZnsResolve(json({ result: record('claim', CLAIM_TX, 7) })),
    ).toEqual({
      kind: 'address',
      address: 'u1now',
      hold: { kind: 'start', registration: { txid: CLAIM_TX, height: 7 } },
    });
  });

  test('Tests that an events answer that is not JSON reads as no registration', () => {
    expect(
      parseZnsEvents({ ...json({ result: { events: [] } }), body: '<html>' }),
    ).toBeUndefined();
  });

  test('Tests that an events answer that is not 200 reads as no registration', () => {
    expect(
      parseZnsEvents({ ...json({ result: { events: [] } }), status: 502 }),
    ).toBeUndefined();
  });
});

describe('the registration of a resolved name', () => {
  test('Tests that a name carries its registration from one clearnet request when the last action registered it', async () => {
    jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue({
      address: 'u1now',
      txid: CLAIM_TX,
      height: 7,
      lastAction: 'claim',
    } as never);
    const events = jest.spyOn(ZNS.prototype, 'events');
    await expect(
      resolveZnsName('zecsy.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1now',
      registration: { txid: CLAIM_TX, height: 7 },
    });
    expect(events).not.toHaveBeenCalled();
  });

  test('Tests that a name carries the registration from its events on clearnet when the last action was an update', async () => {
    jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue({
      address: 'u1now',
      txid: UPDATE_TX,
      height: 30,
      lastAction: 'update',
    } as never);
    const events = jest.spyOn(ZNS.prototype, 'events').mockResolvedValue({
      events: [
        event(3, 'update', UPDATE_TX, 30),
        event(1, 'claim', CLAIM_TX, 10),
      ],
      total: 2,
    } as never);
    await expect(
      resolveZnsName('zecsy.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1now',
      registration: { txid: CLAIM_TX, height: 10 },
    });
    expect(events).toHaveBeenCalledWith({ name: 'zecsy', limit: 50 });
  });

  test('Tests that the address resolves with the registration marked unread when the events request fails', async () => {
    jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue({
      address: 'u1now',
      txid: UPDATE_TX,
      height: 30,
      lastAction: 'update',
    } as never);
    jest.spyOn(ZNS.prototype, 'events').mockRejectedValue(new Error('offline'));
    const found = await resolveZnsName(
      'zecsy.zcash',
      ChainNameEnum.mainChainName,
    );
    expect(found).toEqual({
      ok: true,
      address: 'u1now',
      registrationUnread: true,
    });
    expect(found).not.toHaveProperty('registration');
  });

  test('Tests that the address resolves with the registration marked unread and no events request when the last action is unknown', async () => {
    jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue({
      address: 'u1now',
      txid: CLAIM_TX,
      height: 7,
      lastAction: 'transmogrify',
    } as never);
    const events = jest.spyOn(ZNS.prototype, 'events');
    await expect(
      resolveZnsName('zecsy.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1now',
      registrationUnread: true,
    });
    expect(events).not.toHaveBeenCalled();
  });

  test('Tests that the address resolves with the registration marked unread when the record has no txid, height or action to read', async () => {
    const events = jest.spyOn(ZNS.prototype, 'events');
    for (const found of [
      { address: 'u1now', height: 7, lastAction: 'claim' },
      { address: 'u1now', txid: CLAIM_TX, height: -1, lastAction: 'claim' },
      { address: 'u1now', txid: CLAIM_TX, height: 7 },
    ]) {
      clearZnsCache();
      jest
        .spyOn(ZNS.prototype, 'resolveName')
        .mockResolvedValue(found as never);
      await expect(
        resolveZnsName('zecsy.zcash', ChainNameEnum.mainChainName),
      ).resolves.toEqual({
        ok: true,
        address: 'u1now',
        registrationUnread: true,
      });
    }
    expect(events).not.toHaveBeenCalled();
  });

  test('Tests that both requests travel the mixnet when private lookups are on. The events request follows an update and neither reaches the SDK or clearnet.', async () => {
    const sdkResolve = jest.spyOn(ZNS.prototype, 'resolveName');
    const sdkEvents = jest.spyOn(ZNS.prototype, 'events');
    const { transport, asked } = nymIndexer(record('update', UPDATE_TX, 30), [
      event(3, 'update', UPDATE_TX, 30),
      event(1, 'claim', CLAIM_TX, 10),
    ]);
    setPrivateLookups(true);
    setLookupTransports({ nym: transport, clearnet: clearnetSpy });
    await expect(
      resolveZnsName('zecsy.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1now',
      via: 'nym',
      registration: { txid: CLAIM_TX, height: 10 },
    });
    expect(asked).toEqual(['resolve', 'events']);
    expect(sdkResolve).not.toHaveBeenCalled();
    expect(sdkEvents).not.toHaveBeenCalled();
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });

  test('Tests that the mixnet carries one request when the last action registered the name', async () => {
    const { transport, asked } = nymIndexer(record('claim', CLAIM_TX, 7), []);
    setPrivateLookups(true);
    setLookupTransports({ nym: transport, clearnet: clearnetSpy });
    await expect(
      resolveZnsName('zecsy.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1now',
      via: 'nym',
      registration: { txid: CLAIM_TX, height: 7 },
    });
    expect(asked).toEqual(['resolve']);
  });
});
