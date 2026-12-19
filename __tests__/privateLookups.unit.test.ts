import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import type { LookupTransport } from '@app/uris/lookupTransport';
import {
  currentLookupRoute,
  setLookupTransports,
  setPrivateLookups,
} from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import {
  clearZcashMeCache,
  lookupZcashMe,
  zcashMeCacheSize,
  zcashMeCheckFor,
} from '@app/uris/zcashMeProfile';
import {
  mixnetHttp,
  mixnetLookupsAvailable,
  parseMixnetHttp,
} from '@app/walletBackend/utils/mixnetHttp';

const profile = JSON.stringify({ address: 'u1pay', address_verified: true });

const nymAnswering = (status: number, body: string): LookupTransport => ({
  route: 'nym',
  send: jest.fn(async () => ({
    kind: 'answered' as const,
    route: 'nym' as const,
    response: {
      status,
      contentType: 'application/json',
      contentLength: 0,
      body,
    },
  })),
});

const nymDown: LookupTransport = {
  route: 'nym',
  send: jest.fn(async () => ({
    kind: 'failed' as const,
    route: 'nym' as const,
    reason: 'mixnet' as const,
  })),
};

const clearnetSpy: LookupTransport = {
  route: 'clearnet',
  send: jest.fn(async () => ({
    kind: 'failed' as const,
    route: 'clearnet' as const,
    reason: 'network' as const,
  })),
};

beforeEach(() => {
  clearZcashMeCache();
  clearZnsCache();
  jest.clearAllMocks();
});

afterEach(() => {
  setPrivateLookups(false);
  setLookupTransports();
  jest.restoreAllMocks();
});

describe('private lookups setting', () => {
  test('Tests that lookups take clearnet until private lookups are turned on.', () => {
    expect(currentLookupRoute()).toBe('clearnet');
    setPrivateLookups(true);
    expect(currentLookupRoute()).toBe('nym');
  });
});

describe('Zcash.me lookup over the mixnet', () => {
  test('Tests that a profile fetched over the mixnet is marked via Nym when private lookups are on.', async () => {
    setPrivateLookups(true);
    setLookupTransports({
      nym: nymAnswering(200, profile),
      clearnet: clearnetSpy,
    });
    const found = await lookupZcashMe('zooko');
    expect(found).toEqual({
      kind: 'profile',
      profile: expect.objectContaining({ username: 'zooko', via: 'nym' }),
    });
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });

  test('Tests that a mixnet failure reads as mixnet, stays out of the cache and never reaches clearnet.', async () => {
    setPrivateLookups(true);
    setLookupTransports({ nym: nymDown, clearnet: clearnetSpy });
    await expect(lookupZcashMe('zooko')).resolves.toEqual({ kind: 'mixnet' });
    expect(clearnetSpy.send).not.toHaveBeenCalled();
    expect(zcashMeCacheSize()).toBe(0);
  });

  test('Tests that the review check is unchecked with the mixnet flag when the mixnet failed.', () => {
    expect(zcashMeCheckFor('zooko', { kind: 'mixnet' }, 'u1pay')).toEqual({
      kind: 'unchecked',
      name: 'zooko',
      mixnet: true,
    });
  });
});

describe('ZNS resolution over the mixnet', () => {
  test('Tests that a name resolves over the mixnet without the SDK when private lookups are on.', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    const nym = nymAnswering(
      200,
      JSON.stringify({ result: { address: 'u1z' } }),
    );
    setPrivateLookups(true);
    setLookupTransports({ nym, clearnet: clearnetSpy });
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1z',
      via: 'nym',
      registrationUnread: true,
    });
    expect(sdk).not.toHaveBeenCalled();
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });

  test('Tests that a mixnet failure reads as mixnet and the SDK sends nothing in the open.', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    setPrivateLookups(true);
    setLookupTransports({ nym: nymDown, clearnet: clearnetSpy });
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'mixnet' });
    expect(sdk).not.toHaveBeenCalled();
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });

  test('Tests that a mixnet request that times out reads as a failure, is not cached, and the SDK sends nothing in the open.', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    const nymTimesOut: LookupTransport = {
      route: 'nym',
      send: jest.fn(async () => {
        throw new Error('timed out');
      }),
    };
    setPrivateLookups(true);
    setLookupTransports({ nym: nymTimesOut, clearnet: clearnetSpy });
    const first = await resolveZnsName(
      'zooko.zcash',
      ChainNameEnum.mainChainName,
    );
    expect(first.ok).toBe(false);
    await resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName);
    expect(nymTimesOut.send).toHaveBeenCalledTimes(2);
    expect(sdk).not.toHaveBeenCalled();
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });

  test('Tests that a phone with no mixnet module fails the private lookup and the SDK sends nothing in the open.', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    setPrivateLookups(true);
    setLookupTransports({ clearnet: clearnetSpy });
    const found = await resolveZnsName(
      'zooko.zcash',
      ChainNameEnum.mainChainName,
    );
    expect(found.ok).toBe(false);
    expect(sdk).not.toHaveBeenCalled();
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });

  test('Tests that the SDK resolves the name when private lookups are off.', async () => {
    const sdk = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: 'u1sdk' } as never);
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1sdk',
      registrationUnread: true,
    });
    expect(sdk).toHaveBeenCalledTimes(1);
  });
});

describe('mixnetLookupsAvailable', () => {
  test('Tests that lookups over the mixnet are available only when the native module has the mixnet request method', () => {
    expect(mixnetLookupsAvailable({})).toBe(false);
    expect(mixnetLookupsAvailable({ mixnetHttpRequest: async () => '' })).toBe(
      true,
    );
  });
});

describe('mixnetHttp', () => {
  test('Tests that the call reads as unsupported when the native module has no mixnet request method.', async () => {
    await expect(
      mixnetHttp(
        { method: 'GET', url: 'https://zcash.me/api/lookup/a' },
        1000,
        {},
      ),
    ).resolves.toEqual({ kind: 'unsupported' });
  });

  test('Tests that the native module gets the method, URL, headers, body and deadline when it sends a POST.', async () => {
    const mixnetHttpRequest = jest.fn(async () =>
      JSON.stringify({
        status: 200,
        contentType: 'application/json',
        body: '{}',
      }),
    );
    await expect(
      mixnetHttp(
        {
          method: 'POST',
          url: 'https://light.zcash.me/zns-mainnet',
          headers: { 'Content-Type': 'application/json' },
          body: '{"id":1}',
        },
        30000,
        { mixnetHttpRequest },
      ),
    ).resolves.toEqual({
      kind: 'answered',
      status: 200,
      contentType: 'application/json',
      body: '{}',
    });
    expect(mixnetHttpRequest).toHaveBeenCalledWith(
      'POST',
      'https://light.zcash.me/zns-mainnet',
      '{"Content-Type":"application/json"}',
      '{"id":1}',
      30000,
    );
  });

  test('Tests that a rejected native call reads as failed.', async () => {
    const mixnetHttpRequest = jest.fn(async () => {
      throw Object.assign(new Error('no exit'), { code: 'Mixnet' });
    });
    await expect(
      mixnetHttp({ method: 'GET', url: 'https://zcash.me/' }, 1000, {
        mixnetHttpRequest,
      }),
    ).resolves.toEqual({ kind: 'failed', message: 'no exit' });
  });

  test.each([
    ['text that is not JSON', 'oops'],
    [
      'a status that is not an integer',
      '{"status":"200","contentType":"","body":""}',
    ],
    ['a missing body', '{"status":200,"contentType":""}'],
  ])('Tests that %s reads as failed.', (_label, raw) => {
    expect(parseMixnetHttp(raw).kind).toBe('failed');
  });
});

describe('ZNS resolution forced over the mixnet', () => {
  test('Tests that a lookup asked over Nym takes the mixnet while the setting is off, and neither the SDK nor clearnet sends anything.', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    const nym = nymAnswering(
      200,
      JSON.stringify({ result: { address: 'u1z' } }),
    );
    setLookupTransports({ nym, clearnet: clearnetSpy });
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName, {
        fresh: true,
        route: 'nym',
      }),
    ).resolves.toEqual({
      ok: true,
      address: 'u1z',
      via: 'nym',
      registrationUnread: true,
    });
    expect(currentLookupRoute()).toBe('clearnet');
    expect(sdk).not.toHaveBeenCalled();
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });

  test('Tests that a lookup asked over Nym fails with no clearnet retry when the mixnet is down.', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    setLookupTransports({ nym: nymDown, clearnet: clearnetSpy });
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName, {
        fresh: true,
        route: 'nym',
      }),
    ).resolves.toEqual({ ok: false, reason: 'mixnet' });
    expect(sdk).not.toHaveBeenCalled();
    expect(clearnetSpy.send).not.toHaveBeenCalled();
  });
});
