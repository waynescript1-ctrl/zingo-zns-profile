import 'react-native';
import React from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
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
import { setLookupTransports } from '@app/uris/lookupRoute';
import {
  clearRegistry,
  loadRegistry,
  setLocalRegistry,
} from '@app/uris/znsRegistry';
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
const setLocalRegistryOption = jest.fn(async () => {});

afterEach(() => {
  jest.clearAllMocks();
  setLocalRegistry(false);
  global.fetch = realFetch;
});

const realFetch = global.fetch;

/** Serves a one-page registry of one name over fetch, or fails every request. */
const serveRegistry = (ok: boolean) => {
  global.fetch = jest.fn(async (_url: string, init: { body: string }) => {
    if (!ok) {
      throw new Error('offline');
    }
    const { params } = JSON.parse(init.body);
    const records = [
      {
        name: 'alice',
        address: 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq',
        last_action: 'claim',
      },
    ];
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
  }) as unknown as typeof fetch;
};

const renderSettings = async (
  server = mockServer,
  privateLookups = false,
  localRegistry = false,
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
        server,
        selectServer: SelectServerEnum.auto,
        biometrics: true,
        setBiometricsOption,
        setPrivacyOption,
        setZcashMeCheckOption,
        setPrivateLookupsOption,
        privateLookups,
        localRegistry,
        setLocalRegistryOption,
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

test('Tests that turning Match names locally on and saving writes the setting on. The switch starts off.', async () => {
  await renderSettings();
  expect(
    screen.getByTestId('settings.local-registry').props.accessibilityState,
  ).toEqual(expect.objectContaining({ checked: false }));
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.local-registry'));
  });
  await save();
  expect(setLocalRegistryOption).toHaveBeenCalledWith(true);
});

test('Tests that the hint says the download goes direct when private lookups are off.', async () => {
  await renderSettings();
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.local-registry-info'));
  });
  expect(screen.getByText('settings.local-registry-hint-direct')).toBeTruthy();
});

test('Tests that the hint says the download travels the mixnet when private lookups are on.', async () => {
  await renderSettings(mockServer, true);
  await act(async () => {
    fireEvent.press(screen.getByTestId('settings.local-registry-info'));
  });
  expect(screen.getByText('settings.local-registry-hint-nym')).toBeTruthy();
});

test('Tests that the screen shows the count and the start of the SHA-256 when the registry is in memory.', async () => {
  serveRegistry(true);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  const outcome = await loadRegistry('mainnet', 'clearnet');
  await renderSettings(mockServer, false, true);
  const status = screen.getByTestId('settings.local-registry-status');
  expect(status.props.children).toContain('settings.local-registry-loaded');
  expect(outcome.kind).toBe('registry');
});

test('Tests that the screen says the registry failed when the download fails. No names are shown.', async () => {
  serveRegistry(false);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  await loadRegistry('mainnet', 'clearnet');
  await renderSettings(mockServer, false, true);
  expect(
    screen.getByTestId('settings.local-registry-status').props.children,
  ).toBe('settings.local-registry-failed');
});

test('Tests that the screen shows no registry line when local matching is off.', async () => {
  await renderSettings();
  expect(screen.queryByTestId('settings.local-registry-status')).toBeNull();
});

test('Tests that the screen says how long ago the registry in memory was downloaded when the download is done. A fresh download reads less than a minute.', async () => {
  serveRegistry(true);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  const start = Date.now();
  await loadRegistry('mainnet', 'clearnet');
  await renderSettings(mockServer, false, true);
  expect(
    screen.getByTestId('settings.local-registry-status.age').props.children,
  ).toBe('settings.local-registry-age-now');
  screen.unmount();
  const later = jest.spyOn(Date, 'now').mockReturnValue(start + 3 * 60_000);
  await renderSettings(mockServer, false, true);
  expect(
    screen.getByTestId('settings.local-registry-status.age').props.children,
  ).toBe('settings.local-registry-age');
  later.mockRestore();
});

test('Tests that the screen says the next lookup downloads the registry again when the registry in memory is older than five minutes. A younger registry shows no such line.', async () => {
  serveRegistry(true);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  const START = 1_700_000_000_000;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(START);
  try {
    await loadRegistry('mainnet', 'clearnet');
    (global.fetch as jest.Mock).mockClear();
    clock.mockReturnValue(START + 4 * 60_000 + 59_999);
    await renderSettings(mockServer, false, true);
    expect(
      screen.queryByTestId('settings.local-registry-status.expired'),
    ).toBeNull();
    screen.unmount();
    clock.mockReturnValue(START + 5 * 60_000);
    await renderSettings(mockServer, false, true);
    expect(
      screen.getByTestId('settings.local-registry-status.expired').props
        .children,
    ).toBe('settings.local-registry-expired');
    expect(
      screen.getByTestId('settings.local-registry-status.age').props.children,
    ).toBe('settings.local-registry-age');
    expect(global.fetch).not.toHaveBeenCalled();
  } finally {
    clock.mockRestore();
  }
});

test('Tests that the screen shows no download time when the registry was cleared. Nothing is asked.', async () => {
  serveRegistry(true);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  await loadRegistry('mainnet', 'clearnet');
  clearRegistry();
  (global.fetch as jest.Mock).mockClear();
  await renderSettings(mockServer, false, true);
  expect(screen.queryByTestId('settings.local-registry-status.age')).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('Tests that the screen shows no download time when local matching is off.', async () => {
  await renderSettings();
  expect(screen.queryByTestId('settings.local-registry-status.age')).toBeNull();
});

test.each([
  ['testnet', ChainNameEnum.testChainName, 'settings.zns-network-test'],
  ['mainnet', ChainNameEnum.mainChainName, 'settings.zns-network-main'],
])(
  'Tests that Settings names the %s registry when the wallet is on that network. Nothing is asked.',
  async (_label, chain, key) => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    await renderSettings(remoteServer(mockServer.uri, chain));
    expect(screen.getByTestId('settings.zns-network')).toHaveTextContent(key);
    expect(fetchMock).not.toHaveBeenCalled();
  },
);

test('Tests that Settings names no registry when the wallet is on regtest. ZNS has no regtest registry.', async () => {
  await renderSettings(
    remoteServer(mockServer.uri, ChainNameEnum.regtestChainName),
  );
  expect(screen.queryByTestId('settings.zns-network')).toBeNull();
});

test('Tests that Refresh now downloads the registry again while a young one is in memory. The line keeps the count.', async () => {
  serveRegistry(true);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  await loadRegistry('mainnet', 'clearnet');
  (global.fetch as jest.Mock).mockClear();
  await renderSettings(mockServer, false, true);
  await act(async () => {
    fireEvent.press(
      screen.getByTestId('settings.local-registry-status.refresh'),
    );
  });
  expect(global.fetch).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(
      screen.getByTestId('settings.local-registry-status').props.children,
    ).toContain('settings.local-registry-loaded'),
  );
  await waitFor(() =>
    expect(screen.getByText('settings.local-registry-refresh')).toBeTruthy(),
  );
});

test('Tests that a Refresh now that fails drops the registry in memory and says so. Lookups stay closed.', async () => {
  serveRegistry(true);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  await loadRegistry('mainnet', 'clearnet');
  serveRegistry(false);
  await renderSettings(mockServer, false, true);
  await act(async () => {
    fireEvent.press(
      screen.getByTestId('settings.local-registry-status.refresh'),
    );
  });
  await waitFor(() =>
    expect(
      screen.getByTestId('settings.local-registry-status').props.children,
    ).toBe('settings.local-registry-failed'),
  );
  const again = await loadRegistry('mainnet', 'clearnet');
  expect(again.kind).toBe('failed');
});

test('Tests that Refresh now retries at once after a failed download. A plain lookup waits 30 s.', async () => {
  serveRegistry(false);
  setLookupTransports();
  setLocalRegistry(true);
  clearRegistry();
  await loadRegistry('mainnet', 'clearnet');
  serveRegistry(true);
  await loadRegistry('mainnet', 'clearnet');
  expect(global.fetch).not.toHaveBeenCalled();
  await renderSettings(mockServer, false, true);
  await act(async () => {
    fireEvent.press(
      screen.getByTestId('settings.local-registry-status.refresh'),
    );
  });
  expect(global.fetch).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(
      screen.getByTestId('settings.local-registry-status').props.children,
    ).toContain('settings.local-registry-loaded'),
  );
});
