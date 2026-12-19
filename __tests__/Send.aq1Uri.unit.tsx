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

const mockLookup = jest.fn();
jest.mock('@app/uris/zcashMeProfile', () => ({
  ...jest.requireActual('@app/uris/zcashMeProfile'),
  lookupZcashMe: (...args: unknown[]) => mockLookup(...args),
}));

const mockReadPins = jest.fn();
const mockPin = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: () => mockReadPins(),
  pinZnsAddress: (...args: unknown[]) => mockPin(...args),
}));

const mockRecordSent = jest.fn();
jest.mock('@app/services/ZcashMeSentImpl', () => ({
  ...jest.requireActual('@app/services/ZcashMeSentImpl'),
  recordSentZcashMe: (...args: unknown[]) => mockRecordSent(...args),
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

// The sending screen is still on top when the send settles.
jest.mock('@app/navigation/navigate', () => ({
  ...jest.requireActual('@app/navigation/navigate'),
  isOnTop: () => true,
}));

import 'react-native';
import React from 'react';

import {
  act,
  fireEvent,
  render,
  waitFor,
  screen,
} from '@testing-library/react-native';
import { deliver } from '@app/navigation/results';
import { useNavigation } from '@react-navigation/native';
import Send from '@screens/Send';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, SendPageStateClass, ToAddrClass } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { HomeTabScreenProps } from '@app/types';
import Utils from '@app/utils';
import ZcashURITargetClass from '@app/uris/classes/ZcashURITargetClass';
import { linkSendState } from '@app/LoadedApp/linkSendState';
import RPCModule from '@app/RPCModule';
import {
  SendPermitInputs,
  sendPermit,
} from '@app/walletBackend/transforms/sendPermit';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';

/** Send mounts its sheet once its container is measured; jest never lays out. */
const layoutSend = () => {
  const container = screen.queryByTestId('send.container');
  if (container) {
    fireEvent(container, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
    });
  }
};

const FEE_ZATOSHIS = 10_000;
const SPENDABLE_ZATOSHIS = 100_000_000;
const previewMock = RPCModule.previewSendProcess as jest.Mock;
const spendableMock = RPCModule.getSpendableBalanceWithAddressInfo as jest.Mock;

const sendPageState = new SendPageStateClass(new ToAddrClass(0));
sendPageState.toaddr.to = 'UA-12345678901234567890';
sendPageState.toaddr.amount = '0.1';

function makeDrawerProps(): HomeTabScreenProps<'Send'> {
  return {
    navigation: mockNavigation,
    route: {
      key: 'Key-1',
      name: Route.Send,
      params: undefined,
    },
  };
}

const translate = (key: string): TranslateType =>
  key === 'send.aq1-uri-invoice'
    ? `${key} #{order} {amount} {slug} {code}`
    : key.startsWith('send.aq1-uri')
      ? `${key} {slug} {code}`
      : key;

const online = mockOnline;

// The state that LoadedApp holds. `sendPermitNow` reads it at call time.
let appState = online;

const setAddressBook = jest.fn();

const sendUi = (
  inputs: SendPermitInputs,
  sendTransaction: jest.Mock,
  addLastSnackbar: jest.Mock,
) => {
  appState = inputs;
  const state = { ...defaultAppContextLoaded };
  state.valueTransfers = mockValueTransfers;
  state.addresses = mockAddresses;
  state.translate = translate;
  state.info = mockInfo;
  state.totalBalance = mockTotalBalance;
  state.sendPageState = sendPageState;
  state.addLastSnackbar = addLastSnackbar;
  state.server = inputs.server;
  state.netInfo = inputs.netInfo;
  state.mixnetView = inputs.mixnetView;
  state.sendPermitNow = () => sendPermit(appState);
  state.sendTransaction = sendTransaction;
  state.setAddressBook = setAddressBook;
  return (
    <ContextAppLoadedProvider value={state}>
      <Send {...makeDrawerProps()} />
    </ContextAppLoadedProvider>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  mockLookup.mockResolvedValue({ kind: 'not-found' });
  mockReadPins.mockResolvedValue({});
  mockPin.mockResolvedValue({});
  mockRecordSent.mockResolvedValue(undefined);
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
  jest
    .spyOn(Utils, 'isValidAddress')
    .mockResolvedValue({ isValid: true, shieldedOnlyUA: '', reach: 'payable' });
  previewMock.mockResolvedValue(JSON.stringify({ fee: FEE_ZATOSHIS }));
  spendableMock.mockResolvedValue(
    JSON.stringify({ spendable_balance: SPENDABLE_ZATOSHIS }),
  );
});

afterEach(() => {
  jest.restoreAllMocks();
});

const DONATION = 'AQ1|baspana-almaty|7KQ2M9XD|hi';
const VOTE = 'AQ1|baspana-almaty|VOTE|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HWA';
const uri = (memo: string) =>
  `zcash:u1fundaddress?amount=0.5&memo=${Buffer.from(memo).toString('base64url')}`;

const scan = async (memo: string) => {
  mockRecheck.mockResolvedValue({ kind: 'none' });
  jest.spyOn(Utils, 'isValidOrchardOrSaplingAddress').mockResolvedValue(true);
  render(sendUi(online, jest.fn(), jest.fn()));
  layoutSend();
  await act(async () => {
    deliver('send.address', uri(memo));
  });
};

describe('Send AQ1 payment URI', () => {
  test('Tests that a scanned URI with an AQ1 donation shows the campaign and the donor code under the memo', async () => {
    await scan(DONATION);
    await waitFor(() =>
      expect(screen.getByTestId('send.aq1-uri')).toHaveTextContent(
        'send.aq1-uri-donation baspana-almaty 7KQ2M9XD',
      ),
    );
  });

  test('Tests that a scanned URI with an AQ1 vote shows the vote line', async () => {
    await scan(VOTE);
    await waitFor(() =>
      expect(screen.getByTestId('send.aq1-uri')).toHaveTextContent(
        'send.aq1-uri-vote baspana-almaty 05VA0QHP',
      ),
    );
  });

  test('Tests that a scanned cashier invoice shows the order, the tenge amount, the shop and the invoice code, never a donation', async () => {
    await scan('AQ1|dukeni-almaty|E7G2V9F5|#8 300 KZT');
    await waitFor(() =>
      expect(screen.getByTestId('send.aq1-uri')).toHaveTextContent(
        'send.aq1-uri-invoice #8 300 dukeni-almaty E7G2V9F5',
      ),
    );
  });

  test('Tests that the line leaves when the memo changes after the scan', async () => {
    await scan(DONATION);
    const field = await waitFor(() => screen.getByTestId('send.memo-field'));
    expect(screen.getByTestId('send.aq1-uri')).toBeTruthy();
    await act(async () => {
      fireEvent.changeText(field, 'thanks');
    });
    expect(screen.queryByTestId('send.aq1-uri')).toBeNull();
  });

  test('Tests that a zcash: link opened from another app shows the AQ1 line under its memo', async () => {
    mockRecheck.mockResolvedValue({ kind: 'none' });
    jest.spyOn(Utils, 'isValidOrchardOrSaplingAddress').mockResolvedValue(true);
    const link = linkSendState(
      new ZcashURITargetClass('u1fundaddress', 0.5, DONATION),
    );
    const before = sendPageState.toaddr;
    sendPageState.toaddr = link.toaddr;
    try {
      render(sendUi(online, jest.fn(), jest.fn()));
      layoutSend();
      await waitFor(() =>
        expect(screen.getByTestId('send.aq1-uri')).toHaveTextContent(
          'send.aq1-uri-donation baspana-almaty 7KQ2M9XD',
        ),
      );
    } finally {
      sendPageState.toaddr = before;
    }
  });

  test('Tests that a send state from outside Send with a typed memo shows no AQ1 line', async () => {
    const typed = new ToAddrClass(0);
    typed.to = 'u1fundaddress';
    typed.memo = DONATION;
    mockRecheck.mockResolvedValue({ kind: 'none' });
    jest.spyOn(Utils, 'isValidOrchardOrSaplingAddress').mockResolvedValue(true);
    const before = sendPageState.toaddr;
    sendPageState.toaddr = typed;
    try {
      render(sendUi(online, jest.fn(), jest.fn()));
      layoutSend();
      await waitFor(() => screen.getByTestId('send.memo-field'));
      expect(screen.queryByTestId('send.aq1-uri')).toBeNull();
    } finally {
      sendPageState.toaddr = before;
    }
  });

  test('Tests that a URI with a plain memo shows no AQ1 line', async () => {
    await scan('thanks for the coffee');
    await waitFor(() => screen.getByTestId('send.memo-field'));
    expect(screen.queryByTestId('send.aq1-uri')).toBeNull();
  });
});
