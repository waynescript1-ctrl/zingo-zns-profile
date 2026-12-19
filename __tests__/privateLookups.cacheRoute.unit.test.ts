/**
 * The lookup caches remember the route that produced each answer: an answer
 * fetched in the open is never handed back as a private one after private
 * lookups are turned on, and an answer fetched over Nym keeps its tag when it
 * comes from the cache.
 */
import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import type { LookupTransport } from '@app/uris/lookupTransport';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import {
  clearZcashMeCache,
  lookupZcashMe,
  peekZcashMe,
} from '@app/uris/zcashMeProfile';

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
  jest.clearAllMocks();
});

afterEach(() => {
  setPrivateLookups(false);
  setLookupTransports();
  jest.restoreAllMocks();
});

describe('ZNS cache and the lookup route', () => {
  test('Tests that a name cached in the open is asked again over Nym once private lookups are on.', async () => {
    const sdk = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: 'u1z' } as never);
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: 'u1z' });

    const nym = answering('nym', resolved);
    setPrivateLookups(true);
    setLookupTransports({ nym, clearnet: answering('clearnet', resolved) });
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: 'u1z', via: 'nym' });
    expect(nym.send).toHaveBeenCalledTimes(1);
    expect(sdk).toHaveBeenCalledTimes(1);
  });

  test('Tests that a name found over Nym keeps its tag when the cache answers.', async () => {
    const nym = answering('nym', resolved);
    setPrivateLookups(true);
    setLookupTransports({ nym, clearnet: answering('clearnet', resolved) });
    const first = await resolveZnsName(
      'zooko.zcash',
      ChainNameEnum.mainChainName,
    );
    const second = await resolveZnsName(
      'zooko.zcash',
      ChainNameEnum.mainChainName,
    );
    expect(first).toEqual({ ok: true, address: 'u1z', via: 'nym' });
    expect(second).toEqual(first);
    expect(nym.send).toHaveBeenCalledTimes(1);
  });

  test('Tests that a name nobody holds, cached in the open, is asked again over Nym.', async () => {
    jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue(null as never);
    await expect(
      resolveZnsName('nobody.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });

    const nym = answering('nym', resolved);
    setPrivateLookups(true);
    setLookupTransports({ nym, clearnet: answering('clearnet', resolved) });
    await expect(
      resolveZnsName('nobody.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: 'u1z', via: 'nym' });
    expect(nym.send).toHaveBeenCalledTimes(1);
  });
});

describe('Zcash.me cache and the lookup route', () => {
  test('Tests that a profile cached in the open is asked again over Nym and comes back tagged.', async () => {
    const clearnet = answering('clearnet', profile);
    setLookupTransports({ nym: answering('nym', profile), clearnet });
    const open = await lookupZcashMe('zooko');
    expect(open).toEqual({
      kind: 'profile',
      profile: expect.not.objectContaining({ via: 'nym' }),
    });

    const nym = answering('nym', profile);
    setPrivateLookups(true);
    setLookupTransports({ nym, clearnet });
    expect(peekZcashMe('zooko')).toBeUndefined();
    await expect(lookupZcashMe('zooko')).resolves.toEqual({
      kind: 'profile',
      profile: expect.objectContaining({ via: 'nym' }),
    });
    expect(nym.send).toHaveBeenCalledTimes(1);
    expect(clearnet.send).toHaveBeenCalledTimes(1);
  });

  test('Tests that a profile found over Nym is served from the cache with its tag.', async () => {
    const nym = answering('nym', profile);
    setPrivateLookups(true);
    setLookupTransports({ nym, clearnet: answering('clearnet', profile) });
    await lookupZcashMe('zooko');
    await expect(lookupZcashMe('zooko')).resolves.toEqual({
      kind: 'profile',
      profile: expect.objectContaining({ via: 'nym' }),
    });
    expect(peekZcashMe('zooko')).toEqual({
      kind: 'profile',
      profile: expect.objectContaining({ via: 'nym' }),
    });
    expect(nym.send).toHaveBeenCalledTimes(1);
  });
});
