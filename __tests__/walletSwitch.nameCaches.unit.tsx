jest.mock('@app/services/SettingsFileImpl', () => ({
  __esModule: true,
  default: { writeSettings: jest.fn(async () => {}) },
}));

jest.mock('react-native-localize', () => ({
  findBestLanguageTag: jest.fn(() => ({ languageTag: 'en', isRTL: false })),
}));

jest.mock('i18n-js');

import 'react-native';
import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum, remoteServer } from '@app/AppState';
import { LoadedAppClass } from '@app/LoadedApp/LoadedApp';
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
import {
  clearZcashMeCache,
  lookupZcashMe,
  peekZcashMe,
} from '@app/uris/zcashMeProfile';

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const main = ChainNameEnum.mainChainName;

const profile = (status: number, body: unknown) =>
  jest.fn(async (_url: string, _init: { signal: AbortSignal }) => ({
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'content-type' ? 'application/json' : null,
    },
    text: async () => JSON.stringify(body),
  }));

const app = () => {
  const props = {
    addressBook: [],
    addressTags: {},
    handoff: { kind: 'none' },
    server: remoteServer('https://zec.rocks:443', main),
    walletChainName: main,
    translate: (key: string) => key,
    historyNames: true,
    privateLookups: false,
    localRegistry: false,
  } as unknown as ConstructorParameters<typeof LoadedAppClass>[0];
  const loaded = new LoadedAppClass(props);
  loaded.setState = jest.fn();
  Object.assign(loaded, {
    state: { ...loaded.state, switching: { kind: 'none' }, walletId: 'a' },
    rpc: {
      stopSyncProcess: jest.fn(async () => {
        throw new Error('stop');
      }),
    },
  });
  return loaded;
};

beforeEach(() => {
  jest.restoreAllMocks();
  clearZnsCache();
  clearZcashMeCache();
  clearHistoryNames();
  setLookupTransports();
  setPrivateLookups(false);
});

test('Tests that the names, History names and Zcash.me profiles one wallet learned are forgotten when the user switches wallets. The next wallet asks again.', async () => {
  jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue({
    name: 'alice',
    address: PAID,
    txid: 'c'.repeat(64),
    height: 3_000_000,
    lastAction: 'CLAIM',
    nonce: 0,
    signature: null,
    listing: null,
  });
  jest.spyOn(ZNS.prototype, 'events').mockResolvedValue({ events: [], total: 0 });
  await resolveZnsName('alice.zec', main);
  rememberHistoryName(main, PAID, { kind: 'named', name: 'alice' });
  await lookupZcashMe('alice', {
    fetchImpl: profile(200, {
      username: 'alice',
      display_name: 'Alice',
      address: PAID,
      address_verified: true,
      last_verified_at: '2025-10-23T10:58:54.721199+00:00',
      links: [],
    }),
  });
  expect(znsAnsweredAt('alice.zec', main)).toEqual(expect.any(Number));
  expect(historyNameOf(main, PAID)).toBeDefined();
  expect(peekZcashMe('alice')).toBeDefined();
  const loaded = app();
  await loaded
    .switchWallet({ id: 'b' } as Parameters<typeof loaded.switchWallet>[0])
    .catch(() => {});
  expect(znsAnsweredAt('alice.zec', main)).toBeUndefined();
  expect(historyNameOf(main, PAID)).toBeUndefined();
  expect(peekZcashMe('alice')).toBeUndefined();
});
