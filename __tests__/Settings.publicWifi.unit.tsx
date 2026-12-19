import 'react-native';
import React from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Settings from '@screens/Settings';
import {
  defaultAppContextLoaded,
  ContextAppLoadedProvider,
} from '@app/context';
import { Route, SelectServerEnum } from '@app/AppState';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockServer } from '../__mocks__/dataMocks/mockServer';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PUBLIC_WIFI_KEY } from '@app/services/PublicWifiImpl';
import { parseKept } from '@app/uris/publicWifi';

jest.mock('@app/RPCModule', () => {
  const members: Record<PropertyKey, jest.Mock> = {};
  return {
    __esModule: true,
    default: new Proxy(members, {
      get: (target, prop) => (target[prop] ??= jest.fn()),
    }),
  };
});

const mockAvailable = jest.fn(() => true);
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  ...jest.requireActual('@app/walletBackend/utils/mixnetHttp'),
  mixnetLookupsAvailable: () => mockAvailable(),
}));

const mockAuthorize = jest.fn(async () => true);
jest.mock('@app/hooks/useAuthorize', () => ({
  useAuthorize: () => mockAuthorize,
}));

const setBiometricsOption = jest.fn(async () => {});
const setPrivacyOption = jest.fn(async () => {});
const setZcashMeCheckOption = jest.fn(async () => {});
const setPrivateLookupsOption = jest.fn(async () => {});

const disk = new Map<string, string>();

beforeEach(() => {
  disk.clear();
  jest
    .mocked(AsyncStorage.getItem)
    .mockImplementation(async (key: string) => disk.get(key) ?? null);
  jest
    .mocked(AsyncStorage.setItem)
    .mockImplementation(async (key: string, value: string) => {
      disk.set(key, value);
    });
  jest
    .mocked(AsyncStorage.removeItem)
    .mockImplementation(async (key: string) => {
      disk.delete(key);
    });
});

afterEach(() => {
  jest.clearAllMocks();
});

const renderSettings = async (
  privateLookups: boolean,
  zcashMeCheck: boolean,
) => {
  mockNavigation.canGoBack.mockReturnValue(true);
  const props: any = {
    navigation: mockNavigation,
    route: { key: 'Key-1', name: Route.Settings, params: undefined },
  };
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string) => key,
        info: mockInfo,
        totalBalance: mockTotalBalance,
        server: mockServer,
        selectServer: SelectServerEnum.auto,
        biometrics: true,
        setBiometricsOption,
        setPrivacyOption,
        setZcashMeCheckOption,
        setPrivateLookupsOption,
        privateLookups,
        zcashMeCheck,
      }}
    >
      <Settings {...props} />
    </ContextAppLoadedProvider>,
  );
  await screen.findByTestId('settings.securitytitle');
  await act(async () => {});
};

const save = async () => {
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.button.save'));
    /** The button saves a beat after the press, once the keyboard is down. */
    await new Promise(resolve => setTimeout(resolve, 150));
  });
};

const isOn = (testID: string): boolean =>
  screen.getByTestId(testID).props.accessibilityState?.checked === true;

/** Presses the Public Wi-Fi switch when it is not at `value`. */
const flip = async (value: boolean) => {
  expect(isOn('settings.public-wifi')).toBe(!value);
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.public-wifi'));
  });
};

test('Tests that Public Wi-Fi mode turns private lookups on and the Zcash.me check off, says so, and keeps the values it replaced', async () => {
  await renderSettings(false, true);
  expect(isOn('settings.public-wifi')).toBe(false);
  await flip(true);
  expect(isOn('settings.private-lookups')).toBe(true);
  expect(screen.getByTestId('settings.public-wifi-changed')).toBeTruthy();
  await save();
  expect(setPrivateLookupsOption).toHaveBeenCalledWith(true);
  expect(setZcashMeCheckOption).toHaveBeenCalledWith(false);
  expect(parseKept(await AsyncStorage.getItem(PUBLIC_WIFI_KEY))).toEqual({
    privateLookups: false,
    zcashMeCheck: true,
  });
});

test('Tests that turning Public Wi-Fi mode off puts back the values it replaced and forgets them', async () => {
  await AsyncStorage.setItem(
    PUBLIC_WIFI_KEY,
    JSON.stringify({ privateLookups: false, zcashMeCheck: true }),
  );
  await renderSettings(true, false);
  expect(isOn('settings.public-wifi')).toBe(true);
  await flip(false);
  expect(isOn('settings.private-lookups')).toBe(false);
  expect(screen.queryByTestId('settings.public-wifi-changed')).toBeNull();
  await save();
  expect(setPrivateLookupsOption).toHaveBeenCalledWith(false);
  expect(setZcashMeCheckOption).toHaveBeenCalledWith(true);
  expect(await AsyncStorage.getItem(PUBLIC_WIFI_KEY)).toBeNull();
});

test('Tests that private lookups on and the Zcash.me check off set by hand do not read as Public Wi-Fi mode, and on then off leaves them', async () => {
  await renderSettings(true, false);
  expect(isOn('settings.public-wifi')).toBe(false);
  expect(screen.queryByTestId('settings.public-wifi-changed')).toBeNull();
  await flip(true);
  await flip(false);
  expect(isOn('settings.private-lookups')).toBe(true);
  expect(isOn('settings.public-wifi')).toBe(false);
});

test('Tests that a save before the kept values were read leaves them on the disk', async () => {
  disk.set(
    PUBLIC_WIFI_KEY,
    JSON.stringify({ privateLookups: false, zcashMeCheck: true }),
  );
  let release: () => void = () => undefined;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  jest.mocked(AsyncStorage.getItem).mockImplementation(async (key: string) => {
    if (key === PUBLIC_WIFI_KEY) {
      await gate;
    }
    return disk.get(key) ?? null;
  });
  await renderSettings(true, false);
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.privacy'));
  });
  await save();
  expect(setPrivacyOption).toHaveBeenCalled();
  expect(disk.get(PUBLIC_WIFI_KEY)).toBeDefined();
  await act(async () => {
    release();
  });
  expect(isOn('settings.public-wifi')).toBe(true);
});

test('Tests that the mode is hidden where the phone cannot send a lookup over the mixnet', async () => {
  mockAvailable.mockReturnValue(false);
  await renderSettings(false, true);
  expect(screen.queryByTestId('settings.public-wifi')).toBeNull();
  mockAvailable.mockReturnValue(true);
});

test('Tests that kept values that are not two booleans read as none', () => {
  expect(parseKept(null)).toBeUndefined();
  expect(parseKept('not json')).toBeUndefined();
  expect(
    parseKept('{"privateLookups":"yes","zcashMeCheck":false}'),
  ).toBeUndefined();
  expect(
    parseKept('{"privateLookups":true,"zcashMeCheck":false,"name":"x"}'),
  ).toEqual({
    privateLookups: true,
    zcashMeCheck: false,
  });
});
