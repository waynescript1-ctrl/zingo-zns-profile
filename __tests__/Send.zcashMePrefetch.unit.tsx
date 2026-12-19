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

const mockResolve = jest.fn();
jest.mock('@app/uris/resolveZnsName', () => ({
  ...jest.requireActual('@app/uris/resolveZnsName'),
  resolveZnsName: (...args: unknown[]) => mockResolve(...args),
}));

const mockLookup = jest.fn();
jest.mock('@app/uris/zcashMeProfile', () => ({
  ...jest.requireActual('@app/uris/zcashMeProfile'),
  lookupZcashMe: (...args: unknown[]) => mockLookup(...args),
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

import 'react-native';
import React from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import Send from '@screens/Send';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import {
  AddressBookFileClass,
  ChainNameEnum,
  remoteServer,
  Route,
  SendPageStateClass,
  ToAddrClass,
} from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { HomeTabScreenProps } from '@app/types';
import Utils from '@app/utils';
import RPCModule from '@app/RPCModule';
import { sendPermit } from '@app/walletBackend/transforms/sendPermit';
import { advance } from '../__mocks__/advanceTimers';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';

const PEPE = 'u1pepe000000000000000000000000000000000000';

const pepe = new AddressBookFileClass(
  'Pepe',
  PEPE,
  '#e35f36',
  false,
  ChainNameEnum.mainChainName,
  'ZEC',
  'pepe.zec',
);

const props: HomeTabScreenProps<'Send'> = {
  navigation: mockNavigation,
  route: { key: 'Key-1', name: Route.Send, params: undefined },
};

type Setup = {
  to?: string;
  zcashMeCheck?: boolean;
  chain?: ChainNameEnum;
};

const sendUi = ({
  to = '',
  zcashMeCheck = true,
  chain = ChainNameEnum.mainChainName,
}: Setup) => {
  const sendPageState = new SendPageStateClass(new ToAddrClass(0));
  sendPageState.toaddr.to = to;
  const state = { ...defaultAppContextLoaded };
  state.valueTransfers = mockValueTransfers;
  state.addresses = mockAddresses;
  state.translate = (key: string): TranslateType => key;
  state.info = mockInfo;
  state.totalBalance = mockTotalBalance;
  state.sendPageState = sendPageState;
  state.server = remoteServer(mockInfo.serverUri, chain);
  state.netInfo = mockOnline.netInfo;
  state.mixnetView = mockOnline.mixnetView;
  state.sendPermitNow = () => sendPermit(mockOnline);
  state.addressBook = [pepe];
  state.zcashMeCheck = zcashMeCheck;
  return (
    <ContextAppLoadedProvider value={state}>
      <Send {...props} />
    </ContextAppLoadedProvider>
  );
};

/** Lets the pending promises of the render settle. */
const settle = async () => {
  const container = screen.queryByTestId('send.container');
  if (container) {
    fireEvent(container, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
    });
  }
  await act(async () => {});
  await act(async () => {});
};

/** Types a name in To and lets the ZNS lookup answer. */
const typeName = async (name: string) => {
  fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), name);
  advance(700);
  await settle();
};

const signalOf = (call: number): AbortSignal =>
  mockLookup.mock.calls[call][1].signal;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockLookup.mockResolvedValue({ kind: 'not-found' });
  mockResolve.mockResolvedValue({ ok: true, address: PEPE });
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
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Send Zcash.me prefetch', () => {
  test('Tests that nothing goes to zcash.me before the user picks a typed name that resolved', async () => {
    render(sendUi({}));
    await settle();
    await typeName('pepe.zec');
    expect(mockResolve).toHaveBeenCalledWith(
      'pepe.zec',
      ChainNameEnum.mainChainName,
    );
    advance(5000);
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that the Zcash.me lookup starts 400 ms after the user picks a typed name', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: 'u1other' });
    render(sendUi({}));
    await settle();
    await typeName('mila.zec');
    fireEvent.press(screen.getByTestId('send.result.name'));
    await settle();
    advance(399);
    expect(mockLookup).not.toHaveBeenCalled();
    advance(1);
    expect(mockLookup).toHaveBeenCalledTimes(1);
    expect(mockLookup).toHaveBeenCalledWith('mila', {
      signal: expect.any(AbortSignal),
    });
  });

  test('Tests that the Zcash.me lookup starts for a contact that holds a ZNS name', async () => {
    render(sendUi({ to: PEPE }));
    await settle();
    advance(400);
    expect(mockLookup).toHaveBeenCalledWith('pepe', {
      signal: expect.any(AbortSignal),
    });
  });

  test('Tests that Zcash.me gets no request when the name changes within 400 ms', async () => {
    render(sendUi({}));
    await settle();
    await typeName('pepe.zec');
    advance(300);
    fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), 'u1');
    advance(1000);
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that the prefetch stops when the recipient changes and a new typed name sends nothing until it is picked', async () => {
    render(sendUi({ to: PEPE }));
    await settle();
    advance(400);
    expect(signalOf(0).aborted).toBe(false);
    mockResolve.mockResolvedValue({ ok: true, address: 'u1other' });
    fireEvent.press(screen.getByTestId('send.address.clear'));
    await settle();
    await typeName('mila.zec');
    expect(signalOf(0).aborted).toBe(true);
    advance(1000);
    expect(mockLookup).toHaveBeenCalledTimes(1);
  });

  test('Tests that the prefetch stops when Send unmounts', async () => {
    const view = render(sendUi({ to: PEPE }));
    await settle();
    advance(400);
    view.unmount();
    expect(signalOf(0).aborted).toBe(true);
  });

  test('Tests that Zcash.me gets no request when the user turned the check off', async () => {
    render(sendUi({ zcashMeCheck: false }));
    await settle();
    await typeName('pepe.zec');
    advance(1000);
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that Zcash.me gets no request off mainnet', async () => {
    render(sendUi({ chain: ChainNameEnum.testChainName }));
    await settle();
    await typeName('pepe.zec');
    advance(1000);
    expect(mockLookup).not.toHaveBeenCalled();
  });
});
