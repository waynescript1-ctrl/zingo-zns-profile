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

const renderSettings = async (server = mockServer) => {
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
