import 'react-native';
import React from 'react';

import { render, screen } from '@testing-library/react-native';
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
import { countRequest, resetRequestCounts } from '@app/uris/requestCounter';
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

afterEach(() => {
  jest.clearAllMocks();
  resetRequestCounts();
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
        translate: (key: string) =>
          key === 'settings.requests-zns' || key === 'settings.requests-zcashme'
            ? `${key} {all}/{nym}`
            : key,
        info: mockInfo,
        totalBalance: mockTotalBalance,
        server,
        selectServer: SelectServerEnum.auto,
      }}
    >
      <Settings {...props} />
    </ContextAppLoadedProvider>,
  );
  await screen.findByTestId('settings.securitytitle');
};

test('Tests that Settings shows the requests of this session to each service, in all and over Nym', async () => {
  countRequest('zns', 'clearnet');
  countRequest('zns', 'nym');
  countRequest('zcashme', 'nym');
  await renderSettings();
  expect(screen.getByTestId('settings.requests-zns')).toHaveTextContent(
    'settings.requests-zns 2/1',
  );
  expect(screen.getByTestId('settings.requests-zcashme')).toHaveTextContent(
    'settings.requests-zcashme 1/1',
  );
});

test('Tests that Settings shows zero requests before any lookup', async () => {
  await renderSettings();
  expect(screen.getByTestId('settings.requests-zns')).toHaveTextContent(
    'settings.requests-zns 0/0',
  );
});

test('Tests that Settings hides the request counts on regtest, which has no ZNS', async () => {
  await renderSettings(
    remoteServer(
      'https://regtest.example:9067',
      ChainNameEnum.regtestChainName,
    ),
  );
  expect(screen.queryByTestId('settings.requests')).toBeNull();
});
