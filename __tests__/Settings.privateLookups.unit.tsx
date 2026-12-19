import 'react-native';
import React from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Settings from '@screens/Settings';
import {
  defaultAppContextLoaded,
  ContextAppLoadedProvider,
} from '@app/context';
import {
  ChainNameEnum,
  Route,
  SelectServerEnum,
  remoteServer,
} from '@app/AppState';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockServer } from '../__mocks__/dataMocks/mockServer';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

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

afterEach(() => {
  jest.clearAllMocks();
});

const renderSettings = async (server = mockServer, privateLookups = false) => {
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
        server,
        selectServer: SelectServerEnum.auto,
        biometrics: true,
        setBiometricsOption,
        setPrivacyOption,
        setZcashMeCheckOption,
        setPrivateLookupsOption,
        privateLookups,
      }}
    >
      <Settings {...props} />
    </ContextAppLoadedProvider>,
  );
  await screen.findByTestId('settings.securitytitle');
};

const save = async () => {
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.button.save'));
    /** The button saves a beat after the press, once the keyboard is down. */
    await new Promise(resolve => setTimeout(resolve, 150));
  });
};

test('Tests that turning private lookups on and saving writes the setting on. The switch starts off.', async () => {
  await renderSettings();
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.private-lookups'));
  });

  await save();

  expect(setPrivateLookupsOption).toHaveBeenCalledWith(true);
});

test('Tests that the private lookups switch is hidden off mainnet', async () => {
  await renderSettings(
    remoteServer('https://testnet.example:9067', ChainNameEnum.testChainName),
  );
  expect(screen.queryByTestId('settings.private-lookups')).toBeNull();
});

test('Tests that the private lookups switch is hidden when the app cannot send a lookup over the mixnet. The iOS module has no mixnet request.', async () => {
  mockAvailable.mockReturnValue(false);
  await renderSettings();
  expect(screen.queryByTestId('settings.private-lookups')).toBeNull();
  mockAvailable.mockReturnValue(true);
});

test('Tests that the user can turn private lookups off when the setting is on and the app cannot send over the mixnet', async () => {
  mockAvailable.mockReturnValue(false);
  await renderSettings(mockServer, true);
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.private-lookups'));
  });
  await save();
  expect(setPrivateLookupsOption).toHaveBeenCalledWith(false);
  mockAvailable.mockReturnValue(true);
});

test('Tests that Private lookups is saved before the Zcash.me check when the user turns both on in one save. A Zcash.me request never leaves over clearnet in between.', async () => {
  await renderSettings();
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.zcashme'));
    fireEvent.press(screen.getByTestId('settings.private-lookups'));
  });
  await save();
  expect(setPrivateLookupsOption).toHaveBeenCalledWith(true);
  expect(setZcashMeCheckOption).toHaveBeenCalledWith(true);
  expect(setPrivateLookupsOption.mock.invocationCallOrder[0]).toBeLessThan(
    setZcashMeCheckOption.mock.invocationCallOrder[0],
  );
});
