/**
 * The session counter of requests to the ZNS indexer and zcash.me counts
 * each request that leaves, by service and route, and holds numbers only.
 */
import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { sendLookup, type LookupTransport } from '@app/uris/lookupTransport';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearZcashMeCache, lookupZcashMe } from '@app/uris/zcashMeProfile';
import {
  requestCounts,
  resetRequestCounts,
  serviceOfUrl,
} from '@app/uris/requestCounter';

const answering = (
  route: 'nym' | 'clearnet',
  body: string,
): LookupTransport => ({
  route,
  send: jest.fn(async () => ({
    kind: 'answered' as const,
    route,
    response: {
      status: 200,
      contentType: 'application/json',
      contentLength: 0,
      body,
    },
  })),
});

const resolved = JSON.stringify({ result: { address: 'u1z' } });
const profile = JSON.stringify({ address: 'u1pay', address_verified: true });

beforeEach(() => {
  clearZnsCache();
  clearZcashMeCache();
  resetRequestCounts();
});

afterEach(() => {
  setPrivateLookups(false);
  setLookupTransports();
  jest.restoreAllMocks();
});

describe('request counter', () => {
  test('Tests that the counter starts at zero and holds only numbers.', () => {
    expect(requestCounts()).toEqual({
      zns: { all: 0, nym: 0 },
      zcashme: { all: 0, nym: 0 },
    });
  });

  test('Tests that a name resolved by the SDK in the open counts one ZNS request and none over Nym, and a cached answer counts nothing.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: 'u1z' } as never);
    await resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName);
    await resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName);
    expect(requestCounts().zns).toEqual({ all: 1, nym: 0 });
    expect(requestCounts().zcashme).toEqual({ all: 0, nym: 0 });
  });

  test('Tests that lookups over the mixnet count as Nym requests for their service.', async () => {
    setPrivateLookups(true);
    setLookupTransports({ nym: answering('nym', resolved) });
    await resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName);
    setLookupTransports({ nym: answering('nym', profile) });
    await lookupZcashMe('zooko');
    expect(requestCounts()).toEqual({
      zns: { all: 1, nym: 1 },
      zcashme: { all: 1, nym: 1 },
    });
  });

  test('Tests that a Zcash.me lookup in the open counts one zcash.me request.', async () => {
    setLookupTransports({ clearnet: answering('clearnet', profile) });
    await lookupZcashMe('zooko');
    expect(requestCounts().zcashme).toEqual({ all: 1, nym: 0 });
  });

  test('Tests that nothing is counted when the phone has no mixnet transport and no request leaves.', async () => {
    setPrivateLookups(true);
    setLookupTransports({});
    await resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName);
    await lookupZcashMe('zooko');
    expect(requestCounts()).toEqual({
      zns: { all: 0, nym: 0 },
      zcashme: { all: 0, nym: 0 },
    });
  });

  test('Tests that a request to another host leaves and counts nothing when it is sent on either route.', async () => {
    const other = { method: 'GET' as const, url: 'https://example.com/x' };
    const clearnet = answering('clearnet', '{}');
    const nym = answering('nym', '{}');
    await sendLookup('clearnet', { clearnet }, other);
    await sendLookup('nym', { nym }, other);
    expect(clearnet.send).toHaveBeenCalledTimes(1);
    expect(nym.send).toHaveBeenCalledTimes(1);
    expect(requestCounts()).toEqual({
      zns: { all: 0, nym: 0 },
      zcashme: { all: 0, nym: 0 },
    });
  });

  test('Tests that only the ZNS indexer and zcash.me hosts are counted.', () => {
    expect(serviceOfUrl('https://light.zcash.me/zns-mainnet')).toBe('zns');
    expect(serviceOfUrl('https://zcash.me/api/lookup/a')).toBe('zcashme');
    expect(serviceOfUrl('https://zcash.me.evil.example/x')).toBeUndefined();
    expect(serviceOfUrl('https://example.com/')).toBeUndefined();
  });
});
