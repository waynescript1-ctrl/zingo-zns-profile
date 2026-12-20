// Nym only: no ZNS lookup goes direct. With the setting on, forward and
// reverse lookups and the registry download never reach the clearnet
// transport, the SDK or fetch, and a missing or failing mixnet fails the
// lookup instead of falling back.

const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

const mockResolveName = jest.fn();
const mockResolveAddress = jest.fn();
const mockEvents = jest.fn();
jest.mock('zcashname-sdk', () => ({
  ZNS: jest.fn().mockImplementation(() => ({
    resolveName: (...args: unknown[]) => mockResolveName(...args),
    resolveAddress: (...args: unknown[]) => mockResolveAddress(...args),
    events: (...args: unknown[]) => mockEvents(...args),
  })),
}));

import { ChainNameEnum } from '@app/AppState';
import {
  lookup,
  lookupOn,
  nymOnlyOn,
  refusesDirect,
  setLookupTransports,
  setNymOnly,
  setPrivateLookups,
} from '@app/uris/lookupRoute';
import type { LookupTransport } from '@app/uris/lookupTransport';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearHistoryNames, reverseZnsName } from '@app/uris/reverseZns';
import {
  clearRegistry,
  loadRegistry,
  setLocalRegistry,
} from '@app/uris/znsRegistry';
import { ZNS_INDEXER } from '@app/uris/znsRpc';

jest.setTimeout(20000);

const MAIN = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const CLEARNET_URL = ZNS_INDEXER.mainnet;

const request = {
  method: 'POST' as const,
  url: CLEARNET_URL,
  headers: { 'Content-Type': 'application/json' },
  body: '{"jsonrpc":"2.0"}',
};

const fetchMock = jest.fn();
const realFetch = global.fetch;
const clearSend = jest.fn();
const clearTransport: LookupTransport = {
  route: 'clearnet',
  send: async (...args) => {
    clearSend(...args);
    return {
      kind: 'answered',
      route: 'clearnet',
      response: {
        status: 200,
        contentType: 'application/json',
        contentLength: 0,
        body: '{"result":null}',
      },
    };
  },
};
/** A Nym transport that is down, as on a phone with the mixnet unavailable. */
const nymDown: LookupTransport = {
  route: 'nym',
  send: async () => ({ kind: 'failed', route: 'nym', reason: 'mixnet' }),
};

/** No request of any kind left for the open internet. */
const expectNothingDirect = () => {
  expect(fetchMock).not.toHaveBeenCalled();
  expect(clearSend).not.toHaveBeenCalled();
  expect(mockResolveName).not.toHaveBeenCalled();
  expect(mockResolveAddress).not.toHaveBeenCalled();
  expect(mockEvents).not.toHaveBeenCalled();
};

beforeAll(() => {
  (global as { fetch: unknown }).fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
});

beforeEach(() => {
  jest.clearAllMocks();
  setLookupTransports({ clearnet: clearTransport, nym: nymDown });
  clearZnsCache();
  clearRegistry();
  clearHistoryNames();
});

afterEach(() => {
  setNymOnly(false);
  setPrivateLookups(false);
  setLocalRegistry(false);
  setLookupTransports();
});

describe('Nym only off', () => {
  it('leaves direct lookups as they were', async () => {
    expect(nymOnlyOn()).toBe(false);
    expect(refusesDirect('clearnet')).toBe(false);
    const outcome = await lookup(request);
    expect(outcome.kind).toBe('answered');
    expect(clearSend).toHaveBeenCalledTimes(1);
  });
});

describe('Nym only on, Private lookups off', () => {
  beforeEach(() => {
    setNymOnly(true);
  });

  it('refuses a direct request before any transport sees it', async () => {
    expect(refusesDirect('clearnet')).toBe(true);
    expect(refusesDirect('nym')).toBe(false);
    expect(await lookup(request)).toEqual({
      kind: 'failed',
      route: 'clearnet',
      reason: 'nym-only',
    });
    expect(await lookupOn('clearnet')(request)).toEqual({
      kind: 'failed',
      route: 'clearnet',
      reason: 'nym-only',
    });
    expectNothingDirect();
  });

  it('fails a forward lookup with nym-only and never calls the SDK or fetch', async () => {
    mockResolveName.mockResolvedValue({ address: MAIN });
    const found = await resolveZnsName(
      'alice.zcash',
      ChainNameEnum.mainChainName,
    );
    expect(found).toEqual({ ok: false, reason: 'nym-only' });
    expectNothingDirect();
  });

  it('does not hand back an answer cached on the open internet before it was turned on', async () => {
    setNymOnly(false);
    mockResolveName.mockResolvedValue({ address: MAIN, name: 'alice' });
    await resolveZnsName('alice.zcash', ChainNameEnum.mainChainName);
    setNymOnly(true);
    jest.clearAllMocks();
    const found = await resolveZnsName(
      'alice.zcash',
      ChainNameEnum.mainChainName,
    );
    expect(found).toEqual({ ok: false, reason: 'nym-only' });
    expectNothingDirect();
  });

  it('fails a reverse lookup and never asks for the address directly', async () => {
    const named = await reverseZnsName(MAIN, ChainNameEnum.mainChainName);
    expect(named).toEqual({ kind: 'failed', reason: 'nym-only' });
    expectNothingDirect();
  });

  it('refuses the registry download and a typed name with the local registry on', async () => {
    setLocalRegistry(true);
    expect(await loadRegistry('mainnet', 'clearnet', { force: true })).toEqual({
      kind: 'failed',
      reason: 'nym-only',
    });
    const found = await resolveZnsName(
      'alice.zcash',
      ChainNameEnum.mainChainName,
    );
    expect(found).toEqual({ ok: false, reason: 'nym-only' });
    expectNothingDirect();
  });
});

describe('Nym only on, Private lookups on, mixnet unavailable', () => {
  beforeEach(() => {
    setNymOnly(true);
    setPrivateLookups(true);
  });

  it('fails the forward lookup as mixnet with no clearnet retry', async () => {
    const found = await resolveZnsName(
      'alice.zcash',
      ChainNameEnum.mainChainName,
      {
        fresh: true,
      },
    );
    expect(found.ok).toBe(false);
    expect(found).toEqual({ ok: false, reason: 'mixnet' });
    expectNothingDirect();
  });

  it('fails as unsupported when the phone has no Nym transport at all', async () => {
    setLookupTransports({ clearnet: clearTransport });
    const outcome = await lookup(request);
    expect(outcome).toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'unsupported',
    });
    expectNothingDirect();
  });

  it('fails the registry download and the reverse lookup without going direct', async () => {
    setLocalRegistry(true);
    const outcome = await loadRegistry('mainnet', 'nym', { force: true });
    expect(outcome).toEqual({ kind: 'failed', reason: 'mixnet' });
    const named = await reverseZnsName(MAIN, ChainNameEnum.mainChainName);
    expect(named).toEqual({ kind: 'failed', reason: 'mixnet' });
    expectNothingDirect();
  });

  it('still refuses a forced clearnet route, the one nothing else may take', async () => {
    const found = await resolveZnsName(
      'alice.zcash',
      ChainNameEnum.mainChainName,
      {
        route: 'clearnet',
      },
    );
    expect(found).toEqual({ ok: false, reason: 'nym-only' });
    expectNothingDirect();
  });
});
