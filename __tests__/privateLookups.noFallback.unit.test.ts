const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { NYM_TIMEOUT_MS } from '@app/uris/lookupTransport';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearZcashMeCache, lookupZcashMe } from '@app/uris/zcashMeProfile';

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
  clearZnsCache();
  clearZcashMeCache();
  setLookupTransports();
  setPrivateLookups(true);
});

afterEach(() => {
  setPrivateLookups(false);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('private lookups with the default wiring', () => {
  test('Tests that no request reaches fetch or the ZNS SDK when the mixnet request never settles. Both lookups end as mixnet at the 30 s deadline.', async () => {
    jest.useFakeTimers();
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    mockMixnetHttp.mockReturnValue(new Promise(() => {}));

    const name = resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName);
    const profile = lookupZcashMe('zooko');
    await jest.advanceTimersByTimeAsync(NYM_TIMEOUT_MS);

    await expect(name).resolves.toEqual({ ok: false, reason: 'mixnet' });
    await expect(profile).resolves.toEqual({ kind: 'mixnet' });
    expect(mockMixnetHttp).toHaveBeenCalledTimes(2);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdk).not.toHaveBeenCalled();
  });

  test('Tests that no request reaches fetch or the ZNS SDK when the mixnet request fails. A second lookup asks the mixnet again.', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    mockMixnetHttp.mockResolvedValue({ kind: 'failed', message: 'no exit' });

    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'mixnet' });
    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'mixnet' });
    await expect(lookupZcashMe('zooko')).resolves.toEqual({ kind: 'mixnet' });

    expect(mockMixnetHttp).toHaveBeenCalledTimes(3);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdk).not.toHaveBeenCalled();
  });

  test('Tests that both lookups fail with the mixnet message and reach no server in the open when the app has no mixnet request, as on iOS', async () => {
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    mockMixnetHttp.mockResolvedValue({ kind: 'unsupported' });

    await expect(
      resolveZnsName('zooko.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'mixnet' });
    await expect(lookupZcashMe('zooko')).resolves.toEqual({ kind: 'mixnet' });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdk).not.toHaveBeenCalled();
  });
});
