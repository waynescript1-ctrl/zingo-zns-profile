// The shared mock of the bottom sheet drops the footer. The confirm button
// is in the footer, and this mock renders it below the sheet's children.
jest.mock('@gorhom/bottom-sheet', () => {
  const actual = jest.requireActual('../__mocks__/@gorhom/bottom-sheet');
  const { Fragment, createElement } = require('react');
  return {
    ...actual,
    __esModule: true,
    default: ({
      children,
      footerComponent,
    }: {
      children: unknown;
      footerComponent?: (props: object) => unknown;
    }) =>
      createElement(
        Fragment,
        {},
        children,
        footerComponent ? footerComponent({}) : undefined,
      ),
  };
});

jest.mock('@ui/widgets/priceFetcherStore', () => ({
  __esModule: true,
  PRICE_REFRESH_MAX_MS: 75_000,
  PRICE_STALE_MS: 75_000 + 30_000,
  priceFetcherStore: {
    setDeps: jest.fn(),
    attach: jest.fn(() => () => {}),
    subscribe: jest.fn(() => () => {}),
    snapshot: jest.fn(() => ({
      loading: false,
      nextFetchAt: 0,
      nextFetchDelayMs: 0,
      surfaceActive: false,
    })),
    foregroundReturned: jest.fn(),
    fetch: jest.fn(),
  },
  usePriceFetcherStore: jest.fn(() => ({
    loading: false,
    nextFetchAt: 0,
    nextFetchDelayMs: 0,
    surfaceActive: false,
  })),
  usePriceHealth: jest.fn(() => 'live'),
}));

const mockRecheck = jest.fn();
jest.mock('@app/uris/recheckZnsContact', () => ({
  recheckZnsContact: (...args: unknown[]) => mockRecheck(...args),
}));

const mockReadPins = jest.fn();
const mockPin = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: () => mockReadPins(),
  pinZnsAddress: (...args: unknown[]) => mockPin(...args),
  forgetZnsPin: jest.fn(),
}));

jest.mock('@app/hooks/useAuthorize', () => ({
  useAuthorize: () => async () => true,
}));

jest.mock('@app/RPCModule', () =>
  require('../__mocks__/rpcModuleProxy').rpcModuleProxyMock(),
);

jest.mock('@app/uris', () => ({
  ...jest.requireActual('@app/uris'),
  fetchServerList: jest.fn(),
}));

jest.mock('@app/services/selectingServer', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('@app/navigation/navigate', () => ({
  ...jest.requireActual('@app/navigation/navigate'),
  isOnTop: () => true,
}));

/**
 * Send stays mounted beneath the review, as in the app, and receives the
 * confirmation the review's button delivers.
 */

import 'react-native';
import React from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import Send from '@screens/Send';
import Confirm from '@screens/Confirm';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, SendPageStateClass, ToAddrClass } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { pinOf } from '@app/uris/znsPin';
import Utils from '@app/utils';
import RPCModule from '@app/RPCModule';
import { sendPermit } from '@app/walletBackend/transforms/sendPermit';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';
import { watchConsole } from '../__mocks__/consoleQuiet';

const MEMO = 'rent for may';
watchConsole(['pepe', MEMO]);

const PEPE = 'u1pepe000000000000000000000000000000000000';
const navigate = mockNavigation.navigate as jest.Mock;
const sendTransaction = jest.fn();

const appState = (alias = 'pepe.zec') => {
  const sendPageState = new SendPageStateClass(new ToAddrClass(0));
  sendPageState.toaddr.to = PEPE;
  sendPageState.toaddr.amount = '0.1';
  sendPageState.toaddr.znsAlias = alias;
  sendPageState.toaddr.memo = MEMO;
  return {
    ...defaultAppContextLoaded,
    valueTransfers: mockValueTransfers,
    addresses: mockAddresses,
    translate: (key: string): TranslateType => key,
    info: mockInfo,
    totalBalance: mockTotalBalance,
    sendPageState,
    server: mockOnline.server,
    netInfo: mockOnline.netInfo,
    mixnetView: mockOnline.mixnetView,
    sendPermitNow: () => sendPermit(mockOnline),
    sendTransaction,
    biometrics: false,
    zcashMeCheck: false,
  };
};

/** Presses Send on the form and renders the review it opens above it. */
const review = async (alias?: string) => {
  const state = appState(alias);
  render(
    <ContextAppLoadedProvider value={state}>
      <Send
        navigation={mockNavigation}
        route={{ key: 'Key-1', name: Route.Send, params: undefined }}
      />
    </ContextAppLoadedProvider>,
  );
  fireEvent(screen.getByTestId('send.container'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  });
  const button = await waitFor(() => screen.getByTestId('send.button'), {
    timeout: 5000,
  });
  fireEvent.press(button);
  const params = await waitFor(() => {
    const call = navigate.mock.calls.find(([route]) => route === Route.Confirm);
    expect(call).toBeDefined();
    return call[1];
  });
  return render(
    <ContextAppLoadedProvider value={state}>
      <Confirm
        navigation={mockNavigation}
        route={{ key: 'Key-2', name: Route.Confirm, params }}
      />
    </ContextAppLoadedProvider>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
  mockReadPins.mockResolvedValue({ pepe: pinOf('u1old') });
  mockPin.mockResolvedValue({ pepe: pinOf(PEPE) });
  sendTransaction.mockResolvedValue({ kind: 'sent', receipt: 'txid' });
  mockRecheck.mockResolvedValue({
    kind: 'current',
    alias: 'pepe.zec',
    address: PEPE,
  });
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
  jest
    .spyOn(Utils, 'isValidAddress')
    .mockResolvedValue({ isValid: true, shieldedOnlyUA: '', reach: 'payable' });
  (RPCModule.previewSendProcess as jest.Mock).mockResolvedValue(
    JSON.stringify({ fee: 10_000 }),
  );
  (RPCModule.getSpendableBalanceWithAddressInfo as jest.Mock).mockResolvedValue(
    JSON.stringify({ spendable_balance: 100_000_000 }),
  );
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Send to review with a changed ZNS pin', () => {
  test('Tests that a name saved in capitals reads the pin of its lower-case name and pins under it when the payment leaves', async () => {
    mockRecheck.mockResolvedValue({
      kind: 'current',
      alias: 'PEPE.Zec',
      address: PEPE,
    });
    const view = await review('PEPE.Zec');
    expect(view.getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
    fireEvent.press(view.getByTestId('send.confirm.zns-pin-ack'));
    await act(async () => {
      fireEvent.press(view.getByTestId('send.confirm.button'));
    });
    await waitFor(() =>
      expect(mockPin).toHaveBeenCalledWith('pepe', PEPE, undefined),
    );
  });

  test('Tests that the payment leaves and the name is pinned to the new address when the user acknowledges the changed pin on the review', async () => {
    const view = await review();
    expect(view.getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
    expect(view.getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(view.getByTestId('send.confirm.zns-pin-ack'));
    await act(async () => {
      fireEvent.press(view.getByTestId('send.confirm.button'));
    });
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(mockPin).toHaveBeenCalledWith('pepe', PEPE, undefined),
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('Tests that nothing is sent and the pin keeps the old address when the user presses send without the acknowledgement', async () => {
    const view = await review();
    await act(async () => {
      fireEvent.press(view.getByTestId('send.confirm.button'));
    });
    expect(sendTransaction).not.toHaveBeenCalled();
    expect(mockPin).not.toHaveBeenCalled();
  });
});

describe('Send to review with a name registered again', () => {
  const first = { txid: 'a'.repeat(64), height: 10 };
  const again = { txid: 'c'.repeat(64), height: 20 };

  test('Tests that the payment waits for the tick and the pin takes the new registration when the name was registered again at the paid address', async () => {
    mockReadPins.mockResolvedValue({ pepe: pinOf(PEPE, first) });
    mockRecheck.mockResolvedValue({
      kind: 'current',
      alias: 'pepe.zec',
      address: PEPE,
      registration: again,
    });
    const view = await review();
    expect(view.getByTestId('send.confirm.zns-pin-reregistered')).toBeTruthy();
    await act(async () => {
      fireEvent.press(view.getByTestId('send.confirm.button'));
    });
    expect(sendTransaction).not.toHaveBeenCalled();
    fireEvent.press(view.getByTestId('send.confirm.zns-pin-ack'));
    await act(async () => {
      fireEvent.press(view.getByTestId('send.confirm.button'));
    });
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(mockPin).toHaveBeenCalledWith('pepe', PEPE, again),
    );
  });

  test('Tests that the review shows no warning and the pin takes the registration when an old pin without one meets the same address', async () => {
    mockReadPins.mockResolvedValue({ pepe: pinOf(PEPE) });
    mockRecheck.mockResolvedValue({
      kind: 'current',
      alias: 'pepe.zec',
      address: PEPE,
      registration: again,
    });
    const view = await review();
    expect(view.queryByTestId('send.confirm.zns-pin-reregistered')).toBeNull();
    expect(view.queryByTestId('send.confirm.zns-pin-changed')).toBeNull();
    await act(async () => {
      fireEvent.press(view.getByTestId('send.confirm.button'));
    });
    await waitFor(() =>
      expect(mockPin).toHaveBeenCalledWith('pepe', PEPE, again),
    );
  });
});

describe('A send to a name that fails', () => {
  test.each([
    [
      'answers an error',
      () =>
        Promise.resolve({
          kind: 'error',
          errorKey: 'loadedapp.connection-error',
        }),
    ],
    ['throws', () => Promise.reject(new Error('backend gone'))],
  ])(
    'Tests that no console call carries the name or the memo when the backend %s. The name is not pinned.',
    async (_how, failure) => {
      sendTransaction.mockImplementation(failure);
      const view = await review();
      fireEvent.press(view.getByTestId('send.confirm.zns-pin-ack'));
      await act(async () => {
        fireEvent.press(view.getByTestId('send.confirm.button'));
      });
      await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));
      expect(mockPin).not.toHaveBeenCalled();
    },
  );
});
