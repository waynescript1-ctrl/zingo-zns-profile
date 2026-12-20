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
import { ZNS } from 'zcashname-sdk';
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
  key.startsWith('send.aq1-uri') ? `${key} {slug} {code}` : key;
const parseAddressMock = RPCModule.parseAddressInfo as jest.Mock;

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
  state.privateLookups = false;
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

/**
 * The donation request of the Ashyq Qor fund for its live testnet round, as
 * `tools/path.py` of waynescript1-ctrl/ashyq-qor builds it (step 1 of the
 * path): a receive address of the fund2 watch-only wallet, 0.01 and the
 * donation's AQ1 memo, no label. The fund publishes no ZNS name.
 */
const FUND_ADDRESS =
  'utest1y28lfjqqce8f6uurmlheazhftwkplamz2vdmvt2evkpdymd5lzh4eaawn5zqv9l0d99smzgx4fm4nd07d73k5vkdvqmdjq9d6ycnl8jg';
const FUND_MEMO = 'AQ1|auyl-mektep|77S25X98|round Q4: school books';
const fundRequest = (address: string) =>
  `zcash:${address}?amount=0.01&memo=${Buffer.from(FUND_MEMO).toString('base64url')}`;
/** The same request shape with a mainnet stand-in address. */
const MAINNET_STAND_IN = 'u1fundaddress';

const LABELLED = `zcash:u1fundaddress?amount=0.5&label=pepe.zec&memo=${Buffer.from(
  FUND_MEMO,
).toString('base64url')}`;

/** The rows Send shows under To and the memo for the request it holds. */
const rowsShown = () =>
  [
    'send.qr-label-unchecked',
    'send.qr-label-nobody',
    'send.qr-label-match',
    'send.qr-label-lookalike',
    'send.contact-twin',
    'send.clipboard-swap',
    'send.aq1-uri',
  ].filter(id => screen.queryByTestId(id) !== null);

const mount = (addLastSnackbar = jest.fn()) => {
  mockRecheck.mockResolvedValue({ kind: 'none' });
  jest.spyOn(Utils, 'isValidOrchardOrSaplingAddress').mockResolvedValue(true);
  const view = render(sendUi(online, jest.fn(), addLastSnackbar));
  layoutSend();
  return view;
};

const field = () => screen.getByTestId('send.addressplaceholder');

describe('Send entries of a payment request', () => {
  test('Tests that a scanned request gets the same label check and AQ1 line as the same request pasted', async () => {
    const scanned = mount();
    await act(async () => {
      deliver('send.address', LABELLED);
    });
    await waitFor(() =>
      expect(screen.getByTestId('send.aq1-uri')).toBeTruthy(),
    );
    const afterScan = rowsShown();
    expect(afterScan).toEqual(['send.qr-label-unchecked', 'send.aq1-uri']);
    scanned.unmount();

    mount();
    await act(async () => {
      fireEvent.changeText(field(), LABELLED);
    });
    await waitFor(() =>
      expect(screen.getByTestId('send.aq1-uri')).toBeTruthy(),
    );
    expect(rowsShown()).toEqual(afterScan);
  });

  test('Tests that a zcash: link opened from another app gets the same rows as the scan', async () => {
    const target = new ZcashURITargetClass('u1fundaddress', 0.5, FUND_MEMO);
    target.label = 'pepe.zec';
    const before = sendPageState.toaddr;
    sendPageState.toaddr = linkSendState(target).toaddr;
    try {
      mount();
      await waitFor(() =>
        expect(screen.getByTestId('send.aq1-uri')).toBeTruthy(),
      );
      expect(rowsShown()).toEqual(['send.qr-label-unchecked', 'send.aq1-uri']);
    } finally {
      sendPageState.toaddr = before;
    }
  });

  test('Tests that a payment link to a Sapling address shows the Sapling refusal and still shows the label row when the link carries a name label. The emulator run of 19 Dec 2026 showed both on a testnet wallet, docs/img/testnet-zt-qrlabel-sapling.png.', async () => {
    mount();
    jest.spyOn(Utils, 'isValidAddress').mockResolvedValue({
      isValid: true,
      shieldedOnlyUA: '',
      reach: 'saplingPoolClosed',
    });
    await act(async () => {
      deliver(
        'send.address',
        'zcash:zs17xwek7t788enw3zc88d5e54s4tz006uv5yclzet8c3z6j423ymfu98c5u0thd6zp4e6p2jumnna?amount=0.0001&label=pepe.zec',
      );
    });
    await waitFor(() =>
      expect(screen.getByText('send.to-sapling')).toBeTruthy(),
    );
    expect(screen.getByTestId('send.qr-label-unchecked')).toBeTruthy();
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that a scanned request sends no name lookup before the user asks', async () => {
    mount();
    await act(async () => {
      deliver('send.address', LABELLED);
    });
    await waitFor(() => screen.getByTestId('send.qr-label-unchecked'));
    expect(screen.getByTestId('send.qr-label-check')).toBeTruthy();
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that the fund request shape on mainnet shows the AQ1 donation line and no label row. The fund has no ZNS name.', async () => {
    mount();
    await act(async () => {
      deliver('send.address', fundRequest(MAINNET_STAND_IN));
    });
    await waitFor(() =>
      expect(screen.getByTestId('send.aq1-uri')).toHaveTextContent(
        'send.aq1-uri-donation auyl-mektep 77S25X98',
      ),
    );
    expect(rowsShown()).toEqual(['send.aq1-uri']);
  });

  test('Tests that the fund testnet request scanned on a mainnet wallet is refused and leaves To as it was', async () => {
    jest.restoreAllMocks();
    parseAddressMock.mockResolvedValue(
      JSON.stringify({
        status: 'success',
        chain_name: 'test',
        address_kind: 'unified',
        receivers_available: ['orchard', 'sapling'],
      }),
    );
    const addLastSnackbar = jest.fn();
    mount(addLastSnackbar);
    await act(async () => {
      deliver('send.address', fundRequest(FUND_ADDRESS));
    });
    await waitFor(() => expect(addLastSnackbar).toHaveBeenCalled());
    expect(JSON.stringify(addLastSnackbar.mock.calls[0])).toContain(
      'uris.notvalid',
    );
    expect(field().props.value).toBe(sendPageState.toaddr.to);
    expect(field().props.value).not.toContain('utest1');
    expect(rowsShown()).toEqual([]);
    expect(parseAddressMock).toHaveBeenCalledWith(FUND_ADDRESS);
  });
});

describe('A payment request whose address is a ZNS name', () => {
  const MEMO = 'Hi maria';
  const memo = Buffer.from(MEMO).toString('base64url');
  const PAYABLE = 'u1payableaddress000000000000';

  beforeEach(() => {
    jest.restoreAllMocks();
    parseAddressMock.mockImplementation(async (address: string) =>
      JSON.stringify(
        address === PAYABLE
          ? {
              status: 'success',
              chain_name: 'main',
              address_kind: 'unified',
              receivers_available: ['orchard', 'sapling'],
            }
          : { status: 'Invalid address' },
      ),
    );
  });

  test.each([
    ['scanned', 'scan', `zcash:maria.zec?amount=7&memo=${memo}`],
    ['pasted', 'paste', `zcash:maria.zec?amount=7&memo=${memo}`],
    [
      'scanned as the first of two payments',
      'scan',
      `zcash:?address=maria.zec&amount=7&memo=${memo}&address.1=${PAYABLE}&amount.1=2`,
    ],
    [
      'scanned as the second of two payments',
      'scan',
      `zcash:?address=${PAYABLE}&amount=2&address.1=maria.zec&amount.1=7&memo.1=${memo}`,
    ],
  ])(
    'Tests that a request to maria.zec with an amount and a memo is refused with the name-not-address message when it is %s. To, the amount and the memo keep what they held, and no name lookup leaves.',
    async (_how, entry, request) => {
      const sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
      const addLastSnackbar = jest.fn();
      mount(addLastSnackbar);
      await act(async () => {
        if (entry === 'scan') {
          deliver('send.address', request);
        } else {
          fireEvent.changeText(field(), request);
        }
      });
      await waitFor(() => expect(addLastSnackbar).toHaveBeenCalled());
      expect(JSON.stringify(addLastSnackbar.mock.calls[0])).toContain(
        'uris.name-not-address',
      );
      expect(field().props.value).toBe(sendPageState.toaddr.to);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 800));
      });
      expect(screen.queryByDisplayValue('7')).toBeNull();
      expect(screen.queryByDisplayValue(MEMO)).toBeNull();
      expect(screen.queryByText(MEMO)).toBeNull();
      expect(screen.queryByTestId('send.button')).toBeNull();
      expect(sdkName).not.toHaveBeenCalled();
      expect(mockLookup).not.toHaveBeenCalled();
    },
  );
});

describe('A payment request for several payments', () => {
  const FIRST = 'u1payablefirst00000000000000';
  const SECOND = 'u1payablesecond0000000000000';

  beforeEach(() => {
    jest.restoreAllMocks();
    parseAddressMock.mockImplementation(async (address: string) =>
      JSON.stringify(
        address === FIRST || address === SECOND
          ? {
              status: 'success',
              chain_name: 'main',
              address_kind: 'unified',
              receivers_available: ['orchard', 'sapling'],
            }
          : { status: 'Invalid address' },
      ),
    );
  });

  test.each([
    [
      'scanned with every payment indexed',
      'scan',
      `zcash:?address.1=${FIRST}&amount.1=1.5&address.2=${SECOND}&amount.2=2.25`,
    ],
    [
      'pasted with every payment indexed',
      'paste',
      `zcash:?address.1=${FIRST}&amount.1=1.5&address.2=${SECOND}&amount.2=2.25`,
    ],
    [
      'scanned with the first payment in the path',
      'scan',
      `zcash:${FIRST}?amount=1.5&address.1=${SECOND}&amount.1=2.25`,
    ],
    [
      'pasted with the first payment in the path',
      'paste',
      `zcash:${FIRST}?amount=1.5&address.1=${SECOND}&amount.1=2.25`,
    ],
  ])(
    'Tests that the whole request is refused with the several-payments message when it is %s. To and the amount keep what they held, and no payment of the request opens a review.',
    async (_how, entry, request) => {
      const addLastSnackbar = jest.fn();
      mount(addLastSnackbar);
      await act(async () => {
        if (entry === 'scan') {
          deliver('send.address', request);
        } else {
          fireEvent.changeText(field(), request);
        }
      });
      await waitFor(() => expect(addLastSnackbar).toHaveBeenCalled());
      expect(JSON.stringify(addLastSnackbar.mock.calls[0])).toContain(
        'uris.multiple-payments',
      );
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 800));
      });
      expect(field().props.value).toBe(sendPageState.toaddr.to);
      expect(field().props.value).not.toContain(FIRST);
      expect(field().props.value).not.toContain(SECOND);
      expect(screen.queryByDisplayValue('1.5')).toBeNull();
      expect(screen.queryByDisplayValue('2.25')).toBeNull();
      expect(
        (mockNavigation.navigate as jest.Mock).mock.calls.some(
          ([route]) => route === Route.Confirm,
        ),
      ).toBe(false);
    },
  );
});
