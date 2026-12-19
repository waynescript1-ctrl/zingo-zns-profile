jest.mock('@app/services/SettingsFileImpl', () => ({
  __esModule: true,
  default: { writeSettings: jest.fn(async () => {}) },
}));

jest.mock('react-native-localize', () => ({
  findBestLanguageTag: jest.fn(() => ({ languageTag: 'en', isRTL: false })),
}));

jest.mock('i18n-js');

import 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { ChainNameEnum, remoteServer } from '@app/AppState';
import { LoadedAppClass } from '@app/LoadedApp/LoadedApp';
import SettingsFileImpl from '@app/services/SettingsFileImpl';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import {
  clearRegistry,
  loadRegistry,
  localRegistryOn,
  registryStatus,
  setLocalRegistry,
} from '@app/uris/znsRegistry';

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const main = ChainNameEnum.mainChainName;

const fetchMock = jest.fn(async (_url: string, init: { body: string }) => {
  const { params } = JSON.parse(init.body);
  const records = [{ name: 'alice', address: PAID, last_action: 'claim' }];
  return {
    status: 200,
    headers: { get: () => 'application/json' },
    text: async () =>
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        result: records.slice(params.offset, params.offset + params.limit),
      }),
  };
});
const realFetch = global.fetch;

const app = (localRegistry: boolean) => {
  const props = {
    addressBook: [],
    addressTags: {},
    handoff: { kind: 'none' },
    server: remoteServer('https://zec.rocks:443', main),
    walletChainName: main,
    translate: (key: string) => key,
    historyNames: true,
    privateLookups: false,
    localRegistry,
  } as unknown as ConstructorParameters<typeof LoadedAppClass>[0];
  const loaded = new LoadedAppClass(props);
  loaded.setState = jest.fn();
  return loaded;
};

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
  setLocalRegistry(false);
});

beforeEach(async () => {
  jest.clearAllMocks();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(true);
  clearRegistry();
  await loadRegistry('mainnet', 'clearnet');
});

test('Tests that the downloaded registry is written to no store and no keychain entry when it arrives.', () => {
  expect(registryStatus('mainnet', 'clearnet').kind).toBe('loaded');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(jest.mocked(Keychain.setGenericPassword)).not.toHaveBeenCalled();
  const written = jest.mocked(SettingsFileImpl.writeSettings).mock.calls;
  expect(JSON.stringify(written)).not.toContain(PAID);
});

test('Tests that the registry is forgotten and local matching stops when the user turns Match names locally off.', async () => {
  await app(true).setLocalRegistryOption(false);
  expect(localRegistryOn()).toBe(false);
  expect(registryStatus('mainnet', 'clearnet')).toEqual({ kind: 'none' });
  expect(SettingsFileImpl.writeSettings).toHaveBeenCalledWith(
    'localRegistry',
    false,
  );
});

test('Tests that the registry is forgotten when the user changes Private lookups. A registry downloaded direct never serves a Nym lookup.', async () => {
  await app(true).setPrivateLookupsOption(true);
  expect(registryStatus('mainnet', 'clearnet')).toEqual({ kind: 'none' });
});

test('Tests that the registry is forgotten when the app closes the wallet.', async () => {
  const loaded = app(true);
  Object.assign(loaded, {
    health: { stop: jest.fn() },
    rpc: { clearTimers: jest.fn(async () => {}), stopMixnetPolling: jest.fn() },
  });
  await loaded.componentWillUnmount().catch(() => {});
  expect(registryStatus('mainnet', 'clearnet')).toEqual({ kind: 'none' });
});

test('Tests that the registry is forgotten when the user switches wallets.', async () => {
  const loaded = app(true);
  Object.assign(loaded, {
    state: { ...loaded.state, switching: { kind: 'none' }, walletId: 'a' },
    rpc: {
      stopSyncProcess: jest.fn(async () => {
        throw new Error('stop');
      }),
    },
  });
  await loaded
    .switchWallet({ id: 'b' } as Parameters<typeof loaded.switchWallet>[0])
    .catch(() => {});
  expect(registryStatus('mainnet', 'clearnet')).toEqual({ kind: 'none' });
});
