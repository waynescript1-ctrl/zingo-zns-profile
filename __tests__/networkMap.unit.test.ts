jest.mock('@app/walletBackend/utils/mixnetFetch', () => ({
  mixnetFetch: jest.fn(async () => ({
    kind: 'fetched',
    status: 500,
    body: '',
  })),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { fetchFiatPrice } from '@app/price/fiatPrice';
import { fetchMayaShieldedMemoTarget } from '@app/swap/mayaShieldedMemo';
import fetchServerList from '@app/uris/fetchServerList';
import type { LookupTransport } from '@app/uris/lookupTransport';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { hostOf, networkMap } from '@app/uris/networkMap';
import type { DestinationId } from '@app/uris/networkMap';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearZcashMeCache, lookupZcashMe } from '@app/uris/zcashMeProfile';
import { mixnetFetch } from '@app/walletBackend/utils/mixnetFetch';

const SERVER = 'https://zec.rocks:443';

const transport = (route: 'nym' | 'clearnet'): LookupTransport => ({
  route,
  send: jest.fn(async () => ({
    kind: 'failed' as const,
    route,
    reason: 'network' as const,
  })),
});

const hostsOf = (id: DestinationId, chain = ChainNameEnum.mainChainName) =>
  networkMap(chain, SERVER).find(row => row.id === id)?.hosts ?? [];

const routeOf = (id: DestinationId) =>
  networkMap(ChainNameEnum.mainChainName, SERVER).find(row => row.id === id)
    ?.nym;

const sentHosts = (send: LookupTransport['send']) =>
  jest.mocked(send).mock.calls.map(([request]) => hostOf(request.url));

let fetchSpy: jest.SpyInstance;

beforeEach(() => {
  clearZnsCache();
  clearZcashMeCache();
  jest.clearAllMocks();
  fetchSpy = jest
    .spyOn(global, 'fetch')
    .mockRejectedValue(new Error('offline in tests'));
});

afterEach(() => {
  setPrivateLookups(false);
  setLookupTransports();
  fetchSpy.mockRestore();
});

describe('networkMap rows', () => {
  test('Tests that each row names the hosts of the constants its requests use.', () => {
    expect(hostsOf('lightwalletd')).toEqual(['zec.rocks']);
    expect(hostsOf('zns')).toEqual(['light.zcash.me']);
    expect(hostsOf('zcashme')).toEqual(['zcash.me']);
    expect(hostsOf('price')).toEqual(['api.coingecko.com', 'api.coinbase.com']);
    expect(hostsOf('servers')).toEqual(['hosh.zec.rocks']);
    expect(hostsOf('swap')).toEqual([
      'api.swapkit.dev',
      'midgard.mayachain.info',
      'gateway.liquify.com',
      'mayanode.mayachain.info',
    ]);
    expect(hostsOf('explorer')).toEqual(
      expect.arrayContaining(['mainnet.zcashexplorer.app', 'shieldedscan.xyz']),
    );
    expect(hostsOf('explorer')).not.toContain('');
  });

  test('Tests that testnet drops Zcash.me and swaps, and regtest lists only its server.', () => {
    const test = networkMap(ChainNameEnum.testChainName, SERVER).map(
      row => row.id,
    );
    expect(test).not.toContain('zcashme');
    expect(test).not.toContain('swap');
    expect(hostsOf('explorer', ChainNameEnum.testChainName)).toEqual(
      expect.arrayContaining(['testnet.zcashexplorer.app']),
    );
    expect(
      networkMap(ChainNameEnum.regtestChainName, 'http://127.0.0.1:9067').map(
        row => row.id,
      ),
    ).toEqual(['lightwalletd']);
  });
});

describe('networkMap Nym column', () => {
  test('Tests that the ZNS and Zcash.me rows follow Private lookups, as the lookup code routes them.', async () => {
    expect(routeOf('zns')).toBe('setting');
    expect(routeOf('zcashme')).toBe('setting');
    const sdk = jest.spyOn(ZNS.prototype, 'resolveName');
    const nym = transport('nym');
    const clearnet = transport('clearnet');
    setLookupTransports({ nym, clearnet });
    setPrivateLookups(true);
    await lookupZcashMe('alice');
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    expect(sentHosts(nym.send)).toEqual(['zcash.me', 'light.zcash.me']);
    expect(clearnet.send).not.toHaveBeenCalled();
    expect(sdk).not.toHaveBeenCalled();
    setPrivateLookups(false);
    await lookupZcashMe('bob');
    expect(sentHosts(clearnet.send)).toEqual(hostsOf('zcashme'));
    sdk.mockRestore();
  });

  test('Tests that the price row is always over the mixnet: every source goes to the mixnet fetch and none to fetch.', async () => {
    expect(routeOf('price')).toBe('always');
    await fetchFiatPrice('EUR');
    const hosts = jest
      .mocked(mixnetFetch)
      .mock.calls.map(([url]) => hostOf(url));
    expect(hosts).toEqual(hostsOf('price'));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('Tests that the server list takes the mixnet with a wallet open and a direct fetch in onboarding.', async () => {
    expect(routeOf('servers')).toBe('wallet-open');
    await fetchServerList(ChainNameEnum.mainChainName, 'mixnet');
    expect(hostOf(jest.mocked(mixnetFetch).mock.calls[0][0])).toBe(
      hostsOf('servers')[0],
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    await fetchServerList(ChainNameEnum.mainChainName, 'direct');
    expect(hostOf(String(fetchSpy.mock.calls[0][0]))).toBe(
      hostsOf('servers')[0],
    );
  });

  test('Tests that the swap row is direct: its requests go to fetch and never to the mixnet.', async () => {
    expect(routeOf('swap')).toBe('never');
    await fetchMayaShieldedMemoTarget().catch(() => undefined);
    expect(hostsOf('swap')).toContain(
      hostOf(String(fetchSpy.mock.calls[0][0])),
    );
    expect(mixnetFetch).not.toHaveBeenCalled();
  });
});

describe('hostOf', () => {
  test.each([
    ['https://Light.Zcash.me/zns-mainnet', 'light.zcash.me'],
    ['https://zcash.me:443/api/lookup/a?x=1', 'zcash.me'],
    ['wss://nym.example#frag', 'nym.example'],
    ['zec.rocks', 'zec.rocks'],
    ['', ''],
  ])(
    'Tests that %j reads as the host %j. Text with no scheme reads as itself.',
    (url, host) => {
      expect(hostOf(url)).toBe(host);
    },
  );
});
