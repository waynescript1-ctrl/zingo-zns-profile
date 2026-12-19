import 'react-native';
import React from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ZNS } from 'zcashname-sdk';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import {
  ChainNameEnum,
  Route,
  SelectServerEnum,
  ValueTransferType,
  remoteServer,
} from '@app/AppState';
import ValueTransferLine from '@screens/History/components/ValueTransferLine';
import ValueTransferDetail from '@screens/ValueTransferDetail';
import Settings from '@screens/Settings';
import { clearZnsCache } from '@app/uris/resolveZnsName';
import { clearHistoryNames, requestHistoryName } from '@app/uris/reverseZns';
import { setPrivateLookups } from '@app/uris/lookupRoute';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockServer } from '../__mocks__/dataMocks/mockServer';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';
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

const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  ...jest.requireActual('@app/walletBackend/utils/mixnetHttp'),
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
  mixnetLookupsAvailable: () => true,
}));

jest.mock('@app/hooks/useAuthorize', () => ({
  useAuthorize: () => async () => true,
}));

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const main = ChainNameEnum.mainChainName;
const sent: ValueTransferType = { ...mockValueTransfers[0], address: PAID };

const registration = (name: string, address: string) => ({
  name,
  address,
  txid: 't',
  height: 1,
  nonce: 0,
  signature: null,
  lastAction: 'CLAIM' as const,
  listing: null,
});

const context = (historyNames: boolean) => ({
  ...defaultAppContextLoaded,
  translate: (key: string) => key,
  info: mockInfo,
  server: mockServer,
  historyNames,
});

const row = (historyNames = true, vt = sent) =>
  render(
    <ContextAppLoadedProvider value={context(historyNames)}>
      <ValueTransferLine
        index={0}
        hairline
        vt={vt}
        setValueTransferDetailModalShow={jest.fn()}
        registerSwipeable={jest.fn()}
        closeAllSwipeables={jest.fn()}
        closeOtherSwipeables={jest.fn()}
      />
    </ContextAppLoadedProvider>,
  );

const detail = (historyNames = true) =>
  render(
    <ContextAppLoadedProvider value={context(historyNames)}>
      <ValueTransferDetail
        navigation={mockNavigation}
        route={{
          key: 'Key-1',
          name: Route.ValueTransferDetail,
          params: {
            index: 0,
            vt: sent,
            valueTransfersSliced: [sent],
            totalLength: 1,
          },
        }}
      />
    </ContextAppLoadedProvider>,
  );

const settle = () =>
  act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearHistoryNames();
  setPrivateLookups(false);
});

afterAll(() => setPrivateLookups(false));

describe('ZNS names in History', () => {
  test('Tests that the row and the detail show the name when the reverse and forward lookups agree. The row names the address instead of its short form.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([registration('alice', PAID)]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(registration('alice', PAID));

    row();
    await settle();
    expect(screen.getByText('alice.zcash')).toBeTruthy();
    expect(screen.queryByText('send.via-nym', { exact: false })).toBeNull();

    detail();
    await settle();
    expect(screen.getByTestId('valuetransferdetail.zns')).toBeTruthy();
    expect(screen.getAllByText('alice.zcash').length).toBeGreaterThan(0);
  });

  test('Tests that the row keeps the short address when the forward lookup returns another address', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([registration('exchange', PAID)]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(registration('exchange', 'u1another'));

    row();
    await settle();
    expect(screen.queryByText('exchange.zcash')).toBeNull();
    expect(
      screen.getByText(`${PAID.slice(0, 6)}…${PAID.slice(-6)}`),
    ).toBeTruthy();
  });

  test('Tests that no lookup leaves the device when the History names setting is off', async () => {
    const reverse = jest.spyOn(ZNS.prototype, 'resolveAddress');

    row(false);
    detail(false);
    await settle();

    expect(reverse).not.toHaveBeenCalled();
    expect(screen.queryByTestId('valuetransferdetail.zns')).toBeNull();
  });

  test('Tests that the row and the detail carry via Nym when both lookups came over the mixnet', async () => {
    setPrivateLookups(true);
    mockMixnetHttp.mockImplementation(async (request: { body: string }) => {
      const { query } = JSON.parse(request.body).params;
      const result =
        query === PAID
          ? [{ name: 'alice', address: PAID }]
          : { name: 'alice', address: PAID };
      return {
        kind: 'answered',
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, result }),
      };
    });
    requestHistoryName(main, PAID);
    await settle();

    row();
    expect(screen.getByText(/send\.via-nym/)).toBeTruthy();
    detail();
    await settle();
    expect(screen.getByText('send.via-nym')).toBeTruthy();
  });
});

describe('the History names switch', () => {
  const setHistoryNamesOption = jest.fn(async () => {});

  const renderSettings = async (server = mockServer) => {
    mockNavigation.canGoBack.mockReturnValue(true);
    render(
      <ContextAppLoadedProvider
        value={{
          ...defaultAppContextLoaded,
          translate: (key: string) => key,
          info: mockInfo,
          totalBalance: mockTotalBalance,
          server,
          selectServer: SelectServerEnum.auto,
          setHistoryNamesOption,
        }}
      >
        <Settings
          navigation={mockNavigation}
          route={{ key: 'Key-1', name: Route.Settings, params: undefined }}
        />
      </ContextAppLoadedProvider>,
    );
    await screen.findByTestId('settings.securitytitle');
  };

  test('Tests that turning History names on and saving writes the setting on. The switch starts off.', async () => {
    await renderSettings();
    const toggle = screen.getByTestId('settings.history-names');
    expect(toggle.props.accessibilityLabel).toBe(
      'settings.history-names-title',
    );
    await act(async () => {
      fireEvent.press(toggle);
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('settings.button.save'));
      await new Promise(resolve => setTimeout(resolve, 150));
    });

    expect(setHistoryNamesOption).toHaveBeenCalledWith(true);
  });

  test('Tests that the History names switch is hidden on regtest. ZNS runs on mainnet and testnet only.', async () => {
    await renderSettings(
      remoteServer('http://localhost:9067', ChainNameEnum.regtestChainName),
    );
    expect(screen.queryByTestId('settings.history-names')).toBeNull();
  });
});
