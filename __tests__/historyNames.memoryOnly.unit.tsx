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
import { ChainNameEnum, remoteServer } from '@app/AppState';
import { LoadedAppClass } from '@app/LoadedApp/LoadedApp';
import SettingsFileImpl from '@app/services/SettingsFileImpl';
import { currentLookupRoute, setPrivateLookups } from '@app/uris/lookupRoute';
import {
  clearHistoryNames,
  historyNameOf,
  rememberHistoryName,
} from '@app/uris/reverseZns';

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const main = ChainNameEnum.mainChainName;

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
  } as unknown as ConstructorParameters<typeof LoadedAppClass>[0];
  const loaded = new LoadedAppClass(props);
  loaded.setState = jest.fn();
  return loaded;
};

beforeEach(() => {
  jest.clearAllMocks();
  clearHistoryNames();
});

test('Tests that a learned History name is kept in memory and written to no store when it arrives.', () => {
  rememberHistoryName(main, PAID, { kind: 'named', name: 'alice' });
  expect(historyNameOf(main, PAID)).toEqual({ kind: 'named', name: 'alice' });
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});

test('Tests that the History names are forgotten when the user changes Show names in history.', async () => {
  const loaded = app();
  rememberHistoryName(main, PAID, { kind: 'named', name: 'alice' });
  await loaded.setHistoryNamesOption(false);
  expect(historyNameOf(main, PAID)).toBeUndefined();
});

test('Tests that the History names are forgotten when the user changes Private lookups. A name learned over clearnet is not shown as if it came over Nym.', async () => {
  const loaded = app();
  rememberHistoryName(main, PAID, { kind: 'named', name: 'alice' });
  await loaded.setPrivateLookupsOption(true);
  expect(historyNameOf(main, PAID)).toBeUndefined();
});

test('Tests that lookups take the mixnet from the moment the user saves Private lookups on, even when writing the setting fails.', async () => {
  setPrivateLookups(false);
  const loaded = app();
  jest
    .mocked(SettingsFileImpl.writeSettings)
    .mockRejectedValueOnce(new Error('disk full'));
  await loaded.setPrivateLookupsOption(true).catch(() => undefined);
  expect(currentLookupRoute()).toBe('nym');
  setPrivateLookups(false);
});
