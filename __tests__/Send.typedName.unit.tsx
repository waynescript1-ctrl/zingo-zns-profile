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

const mockSentRecords = jest.fn();
jest.mock('@app/services/ZnsSentImpl', () => ({
  ...jest.requireActual('@app/services/ZnsSentImpl'),
  readAllZnsSent: () => mockSentRecords(),
}));

const mockResolve = jest.fn();
const mockAnsweredAt = jest.fn();
jest.mock('@app/uris/resolveZnsName', () => ({
  ...jest.requireActual('@app/uris/resolveZnsName'),
  resolveZnsName: (...args: unknown[]) => mockResolve(...args),
  znsAnsweredAt: (...args: unknown[]) => mockAnsweredAt(...args),
}));

const mockLookup = jest.fn();
jest.mock('@app/uris/zcashMeProfile', () => ({
  ...jest.requireActual('@app/uris/zcashMeProfile'),
  lookupZcashMe: (...args: unknown[]) => mockLookup(...args),
}));

const mockReadPins = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: () => mockReadPins(),
  pinZnsAddress: jest.fn(),
}));

const mockCheckedOnly = jest.fn();
let mockCheckedOnlyListener: ((on: boolean) => void) | undefined;
jest.mock('@app/services/CheckedOnlyImpl', () => ({
  readCheckedOnly: () => mockCheckedOnly(),
  onCheckedOnlyChange: (listener: (on: boolean) => void) => {
    mockCheckedOnlyListener = listener;
    return () => {
      mockCheckedOnlyListener = undefined;
    };
  },
}));

const mockRecheck = jest.fn();
jest.mock('@app/uris/recheckZnsContact', () => ({
  recheckZnsContact: (...args: unknown[]) => mockRecheck(...args),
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
import { pinOf } from '@app/uris/znsPin';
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
import type { TranslateType, ValueTransferType } from '@app/AppState';
import { HomeTabScreenProps } from '@app/types';
import Utils from '@app/utils';
import RPCModule from '@app/RPCModule';
import { sendPermit } from '@app/walletBackend/transforms/sendPermit';
import { advance } from '../__mocks__/advanceTimers';
import { forgetCopy, noteCopy } from '@app/utils/copyWatch';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';

const MARIA = 'u1maria00000000000000000000000000000000000';
const first = { txid: 'a'.repeat(64), height: 10 };
const again = { txid: 'c'.repeat(64), height: 20 };
const navigate = mockNavigation.navigate as jest.Mock;

const props: HomeTabScreenProps<'Send'> = {
  navigation: mockNavigation,
  route: { key: 'Key-1', name: Route.Send, params: undefined },
};

const sendUi = ({
  zcashMeCheck = false,
  includeUAMemo = false,
  privateLookups = false,
  latestBlock = mockInfo.latestBlock,
  chain = ChainNameEnum.mainChainName,
  addressBook = [],
  link,
  offline = false,
  launchAddTagModal = jest.fn(),
  valueTransfers = mockValueTransfers,
}: {
  valueTransfers?: ValueTransferType[];
  launchAddTagModal?: jest.Mock;
  /** The phone reports no network. */
  offline?: boolean;
  addressBook?: AddressBookFileClass[];
  /** The Send state a zcash: link fills before Send opens. */
  link?: { to: string; label: string };
  zcashMeCheck?: boolean;
  includeUAMemo?: boolean;
  privateLookups?: boolean;
  latestBlock?: number;
  chain?: ChainNameEnum;
} = {}) => {
  const sendPageState = new SendPageStateClass(new ToAddrClass(0));
  sendPageState.toaddr.amount = '0.1';
  sendPageState.toaddr.includeUAMemo = includeUAMemo;
  if (link) {
    sendPageState.toaddr.to = link.to;
    sendPageState.toaddr.uriLabel = link.label;
  }
  const state = { ...defaultAppContextLoaded };
  state.valueTransfers = valueTransfers;
  state.addresses = mockAddresses;
  state.translate = (key: string): TranslateType => key;
  state.info = { ...mockInfo, latestBlock };
  state.totalBalance = mockTotalBalance;
  state.sendPageState = sendPageState;
  state.server = remoteServer(mockInfo.serverUri, chain);
  state.netInfo = offline
    ? { ...mockOnline.netInfo, isConnected: false }
    : mockOnline.netInfo;
  state.mixnetView = mockOnline.mixnetView;
  state.sendPermitNow = () => sendPermit(mockOnline);
  state.addressBook = addressBook;
  state.zcashMeCheck = zcashMeCheck;
  state.privateLookups = privateLookups;
  state.launchAddTagModal = launchAddTagModal;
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
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {});
  }
};

/** The params of the review Send opened. */
const reviewParams = () => {
  const call = navigate.mock.calls.find(([route]) => route === Route.Confirm);
  expect(call).toBeDefined();
  return call[1];
};

/** Types `maria.zec`, picks the name the lookup found and opens the review. */
const reviewTypedName = async (setup?: Parameters<typeof sendUi>[0]) => {
  render(sendUi(setup));
  await settle();
  fireEvent.changeText(
    screen.getByTestId('send.addressplaceholder'),
    'maria.zec',
  );
  advance(700);
  await settle();
  fireEvent.press(screen.getByTestId('send.result.name'));
  await settle();
  fireEvent.press(screen.getByTestId('send.button'));
  await settle();
  return reviewParams();
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockAnsweredAt.mockReturnValue(undefined);
  mockSentRecords.mockResolvedValue({});
  mockLookup.mockResolvedValue({ kind: 'not-found' });
  mockReadPins.mockResolvedValue({});
  mockRecheck.mockResolvedValue({ kind: 'none' });
  mockCheckedOnly.mockResolvedValue(false);
  mockResolve.mockResolvedValue({
    ok: true,
    address: MARIA,
    registration: again,
  });
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
  jest
    .spyOn(Utils, 'isValidAddress')
    .mockResolvedValue({ isValid: true, shieldedOnlyUA: '', reach: 'payable' });
  jest.spyOn(Utils, 'isValidOrchardOrSaplingAddress').mockResolvedValue(true);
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

describe('Send review of a typed name', () => {
  test('Tests that the review gets a registered-again check when a typed name carries another registration than its pin', async () => {
    mockReadPins.mockResolvedValue({ maria: pinOf(MARIA, first) });
    const params = await reviewTypedName();
    expect(params.znsPin).toEqual({
      kind: 'reregistered',
      name: 'maria',
      moved: false,
    });
  });

  test('Tests that the review gets a same check when a typed name carries the pinned registration', async () => {
    mockReadPins.mockResolvedValue({ maria: pinOf(MARIA, again) });
    const params = await reviewTypedName();
    expect(params.znsPin).toEqual({ kind: 'same' });
  });
});

describe('Send review leaks', () => {
  test('Tests that the review gets a clearnet name lookup and no profile lookup when the name resolved over clearnet and Zcash.me checks are off', async () => {
    const params = await reviewTypedName();
    expect(params.lookups).toEqual({ name: 'clearnet', profile: undefined });
    expect(params.memoDropped).toBe(false);
  });

  test('Tests that the review gets a Nym name lookup when the name resolved over the mixnet', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: MARIA, via: 'nym' });
    const params = await reviewTypedName();
    expect(params.lookups.name).toBe('nym');
  });

  test('Tests that the review gets a clearnet profile lookup when Zcash.me answered over clearnet', async () => {
    const params = await reviewTypedName({ zcashMeCheck: true });
    expect(mockLookup).toHaveBeenCalled();
    expect(params.lookups.profile).toBe('clearnet');
  });

  test('Tests that Send leaves the memo out and tells the review when the user asked for their address in the memo of a transparent payment', async () => {
    jest
      .spyOn(Utils, 'isValidOrchardOrSaplingAddress')
      .mockResolvedValue(false);
    render(sendUi({ includeUAMemo: true }));
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'tmXyz00000000000000000000000000000000',
    );
    await settle();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    const params = reviewParams();
    expect(params.memoDropped).toBe(true);
    expect(params.sendPageState.toaddr.includeUAMemo).toBe(false);
    expect(params.sendPageState.toaddr.memo).toBe('');
    expect(params.lookups).toEqual({ name: undefined, profile: undefined });
  });
});

describe('Send name lookup and the lookup route', () => {
  test('Tests that the found name is looked up again and tagged via Nym when private lookups are turned on while it is shown', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    const view = render(sendUi());
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'maria.zec',
    );
    advance(700);
    await settle();
    expect(screen.queryByText(/send\.via-nym/)).toBeNull();

    mockResolve.mockResolvedValue({ ok: true, address: MARIA, via: 'nym' });
    view.rerender(sendUi({ privateLookups: true }));
    advance(700);
    await settle();
    expect(mockResolve).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/send\.via-nym/)).toBeTruthy();
  });
});

describe('Send review of a fresh name', () => {
  const recent = { txid: 'd'.repeat(64), height: mockInfo.latestBlock - 5 };

  test('Tests that the found name is marked as registered in the last day and the review gets the caution when its registration is five blocks below the tip', async () => {
    mockResolve.mockResolvedValue({
      ok: true,
      address: MARIA,
      registration: recent,
    });
    render(sendUi());
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'maria.zec',
    );
    advance(700);
    await settle();
    expect(screen.getByText(/send\.name-fresh/)).toBeTruthy();
    fireEvent.press(screen.getByTestId('send.result.name'));
    await settle();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    expect(reviewParams().znsFresh).toEqual({ kind: 'fresh', name: 'maria' });
  });

  test('Tests that the review gets no caution when the registration is older than a day', async () => {
    const params = await reviewTypedName();
    expect(params.znsFresh).toEqual({ kind: 'none' });
    expect(screen.queryByText(/send\.name-fresh/)).toBeNull();
  });

  test('Tests that the found name says its age is unknown and the review gets the age-unknown line when the chain tip is unknown. The name carries a registration.', async () => {
    mockResolve.mockResolvedValue({
      ok: true,
      address: MARIA,
      registration: recent,
    });
    render(sendUi({ latestBlock: 0 }));
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'maria.zec',
    );
    advance(700);
    await settle();
    expect(screen.getByText(/send\.name-age-unknown/)).toBeTruthy();
    expect(screen.queryByText(/send\.name-fresh/)).toBeNull();
    fireEvent.press(screen.getByTestId('send.result.name'));
    await settle();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    expect(reviewParams().znsFresh).toEqual({
      kind: 'age-unknown',
      name: 'maria',
    });
  });

  test('Tests that the found name says nothing of its age and the review gets no line when the chain tip is unknown and the name carries no registration.', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    render(sendUi({ latestBlock: 0 }));
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'maria.zec',
    );
    advance(700);
    await settle();
    expect(screen.getByTestId('send.result.name')).toBeTruthy();
    expect(screen.queryByText(/send\.name-age-unknown/)).toBeNull();
    fireEvent.press(screen.getByTestId('send.result.name'));
    await settle();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    const params = reviewParams();
    expect(params.znsFresh).toEqual({ kind: 'none' });
  });
});

describe('Send review and the one-time Zcash.me check', () => {
  test('Tests that the review gets the name to check once when Zcash.me checks are off', async () => {
    const params = await reviewTypedName();
    expect(params.zcashMeAsk).toBe('maria');
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that the review gets no name to check once when Zcash.me checks are on', async () => {
    const params = await reviewTypedName({ zcashMeCheck: true });
    expect(params.zcashMeAsk).toBeUndefined();
  });
});

describe('Send review of a typed name on testnet', () => {
  const TEST_MARIA = 'utest1maria0000000000000000000000000000000';

  test('Tests that the review gets a registered-again check and no Zcash.me lookup when a testnet name carries another registration than its pin', async () => {
    mockResolve.mockResolvedValue({
      ok: true,
      address: TEST_MARIA,
      registration: again,
    });
    mockReadPins.mockResolvedValue({ maria: pinOf(TEST_MARIA, first) });
    const params = await reviewTypedName({
      chain: ChainNameEnum.testChainName,
      zcashMeCheck: true,
    });
    expect(params.znsPin).toEqual({
      kind: 'reregistered',
      name: 'maria',
      moved: false,
    });
    expect(params.zcashMeAsk).toBeUndefined();
    expect(mockLookup).not.toHaveBeenCalled();
  });
});

describe('Send row of a name with a transparent address or a cached answer', () => {
  const typeName = async () => {
    render(sendUi());
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'maria.zec',
    );
    advance(700);
    await settle();
  };

  test('Tests that the found name says its payments are public when its address is transparent', async () => {
    mockResolve.mockResolvedValue({
      ok: true,
      address: 't1Xyz000000000000000000000000000000',
    });
    await typeName();
    expect(screen.getByText(/send\.name-public/)).toBeTruthy();
  });

  test('Tests that the found name has no public note when its address is shielded', async () => {
    await typeName();
    expect(screen.queryByText(/send\.name-public/)).toBeNull();
  });

  test('Tests that the found name shows how long ago it was checked and the review gets that time when the answer came from the cache', async () => {
    const at = Date.now() - 3 * 60_000;
    mockAnsweredAt.mockReturnValue(at);
    await typeName();
    expect(screen.getByText(/send\.checked-ago/)).toBeTruthy();
    fireEvent.press(screen.getByTestId('send.result.name'));
    await settle();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    expect(reviewParams().checkedAt).toEqual({
      name: at,
      profile: undefined,
    });
  });

  test('Tests that the found name shows no age when the answer just arrived', async () => {
    mockAnsweredAt.mockReturnValue(Date.now());
    await typeName();
    expect(screen.queryByText(/send\.checked-ago/)).toBeNull();
  });
});

describe('Send hint for a pasted address of a named contact', () => {
  test('Tests that pasting the address of a contact saved from a name names the contact and the name and sends no lookup', async () => {
    const maria = new AddressBookFileClass(
      'Maria',
      MARIA,
      '#e35f36',
      false,
      ChainNameEnum.mainChainName,
      'ZEC',
      'maria.zec',
    );
    render(sendUi({ addressBook: [maria] }));
    await settle();
    fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), MARIA);
    advance(700);
    await settle();
    expect(screen.getByTestId('send.address.contact-name')).toBeTruthy();
    expect(mockResolve).not.toHaveBeenCalled();
    expect(mockLookup).not.toHaveBeenCalled();
  });
});

describe('Send look-alikes of a saved contact name', () => {
  const aaron = new AddressBookFileClass(
    'Aaron',
    'u1aaron0000000000000000000000000000000000',
    '#e35f36',
    false,
    ChainNameEnum.mainChainName,
    'ZEC',
    'aaron.zec',
  );
  const paste = async (text: string) => {
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), text);
    });
    advance(700);
    await settle();
  };

  test('Tests that a typed name with a Cyrillic letter names the saved contact it is drawn like', async () => {
    render(sendUi({ addressBook: [aaron] }));
    await settle();
    await paste('\u0430aron.zec');
    expect(screen.getByTestId('send.result.name-lookalike')).toHaveTextContent(
      'send.contact-twin',
      { exact: false },
    );
    expect(mockResolve).not.toHaveBeenCalled();
  });

  test('Tests that a request label drawn like a saved contact shows the yellow row even when the name service agrees', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    render(sendUi({ addressBook: [aaron], privateLookups: true }));
    await settle();
    await paste(`zcash:${MARIA}?amount=0.1&label=aar0n.zec`);
    expect(screen.getByTestId('send.qr-label-match')).toBeTruthy();
    expect(screen.getByTestId('send.contact-twin')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that a request label equal to the saved name or unlike any shows no yellow row', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    render(sendUi({ addressBook: [aaron], privateLookups: true }));
    await settle();
    await paste(`zcash:${MARIA}?amount=0.1&label=aaron.zec`);
    expect(screen.queryByTestId('send.contact-twin')).toBeNull();
    await paste('');
    await paste(`zcash:${MARIA}?amount=0.1&label=bob.zec`);
    expect(screen.queryByTestId('send.contact-twin')).toBeNull();
  });
});

describe('Send receivers of a pasted unified address', () => {
  const paste = async (text: string) => {
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), text);
    });
    advance(700);
    await settle();
  };

  test('Tests that a unified address the wallet pays in Ironwood says it arrives shielded', async () => {
    render(sendUi());
    await settle();
    await paste(MARIA);
    expect(screen.getByTestId('send.address.check')).toHaveTextContent(
      'send.to-shielded',
      { exact: false },
    );
  });

  test('Tests that a unified address with only a transparent receiver says the amount and both addresses are public', async () => {
    jest.spyOn(Utils, 'isValidAddress').mockResolvedValue({
      isValid: true,
      shieldedOnlyUA: '',
      reach: 'transparentOnly',
    });
    render(sendUi());
    await settle();
    await paste(MARIA);
    expect(screen.getByTestId('send.address.transparent')).toHaveTextContent(
      'send.to-public-ua',
    );
    expect(screen.queryByText(/send\.to-shielded/)).toBeNull();
  });
});

describe('Send check of a pasted address against the one just copied', () => {
  const COPIED = 'u1copied0000000000000000000000000000000000';
  const paste = async (text: string) => {
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), text);
    });
    advance(700);
    await settle();
  };
  afterEach(() => forgetCopy());

  test('Tests that pasting another address within a minute of a copy shows the red row and holds the review until the tick', async () => {
    render(sendUi());
    await settle();
    noteCopy(COPIED);
    await paste(MARIA);
    expect(screen.getByTestId('send.clipboard-swap')).toHaveTextContent(
      'send.clipboard-swap',
      { exact: false },
    );
    expect(screen.getByTestId('send.why.clipboard-swap')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    fireEvent.press(screen.getByTestId('send.clipboard-swap-ack'));
    await settle();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that pasting the address just copied shows nothing', async () => {
    render(sendUi());
    await settle();
    noteCopy(MARIA);
    await paste(MARIA);
    expect(screen.queryByTestId('send.clipboard-swap')).toBeNull();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that a paste more than a minute after the copy shows nothing', async () => {
    render(sendUi());
    await settle();
    noteCopy(COPIED);
    advance(61_000);
    await paste(MARIA);
    expect(screen.queryByTestId('send.clipboard-swap')).toBeNull();
  });

  test('Tests that the row leaves once To holds another address', async () => {
    render(sendUi());
    await settle();
    noteCopy(COPIED);
    await paste(MARIA);
    expect(screen.getByTestId('send.clipboard-swap')).toBeTruthy();
    await paste('');
    await paste(COPIED);
    expect(screen.queryByTestId('send.clipboard-swap')).toBeNull();
  });
});

describe('Send with only checked recipients', () => {
  const maria = new AddressBookFileClass(
    'Maria',
    MARIA,
    '#e35f36',
    false,
    ChainNameEnum.mainChainName,
    'ZEC',
  );
  const paste = async (text: string) => {
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), text);
    });
    advance(700);
    await settle();
  };

  test('Tests that a pasted address leaves the review as it was when the setting is off', async () => {
    render(sendUi());
    await settle();
    await paste(MARIA);
    expect(screen.queryByTestId('send.checked-only')).toBeNull();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that a pasted address nothing vouches for holds the review and offers to save it when the setting is on', async () => {
    mockCheckedOnly.mockResolvedValue(true);
    const launchAddTagModal = jest.fn();
    render(sendUi({ launchAddTagModal }));
    await settle();
    await paste(MARIA);
    expect(screen.getByTestId('send.checked-only')).toBeTruthy();
    expect(screen.queryByTestId('send.checked-only-check')).toBeNull();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    fireEvent.press(screen.getByTestId('send.checked-only-save'));
    expect(launchAddTagModal).toHaveBeenCalledWith(MARIA, undefined, undefined);
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    expect(navigate).not.toHaveBeenCalledWith(Route.Confirm, expect.anything());
  });

  test('Tests that a saved contact and a name answered this session pass when the setting is on', async () => {
    mockCheckedOnly.mockResolvedValue(true);
    const view = render(sendUi({ addressBook: [maria] }));
    await settle();
    await paste(MARIA);
    expect(screen.queryByTestId('send.checked-only')).toBeNull();
    expect(screen.getByTestId('send.button')).toBeEnabled();
    view.unmount();
    const params = await reviewTypedName();
    expect(screen.queryByTestId('send.checked-only')).toBeNull();
    expect(params.sendPageState.toaddr.to).toBe(MARIA);
  });

  test('Tests that a request label passes once its name matches, after Check on the row', async () => {
    mockCheckedOnly.mockResolvedValue(true);
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    render(sendUi());
    await settle();
    await paste(`zcash:${MARIA}?amount=0.1&label=maria.zec`);
    expect(screen.getByTestId('send.checked-only')).toBeTruthy();
    expect(mockResolve).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.press(screen.getByTestId('send.checked-only-check'));
    });
    await settle();
    expect(screen.getByTestId('send.qr-label-match')).toBeTruthy();
    expect(screen.queryByTestId('send.checked-only')).toBeNull();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that turning the setting on in Settings holds an open Send at once', async () => {
    render(sendUi());
    await settle();
    await paste(MARIA);
    expect(screen.getByTestId('send.button')).toBeEnabled();
    await act(async () => {
      mockCheckedOnlyListener?.(true);
    });
    expect(screen.getByTestId('send.checked-only')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
  });
});

describe('Send name search with no network', () => {
  const maria = new AddressBookFileClass(
    'Maria',
    MARIA,
    '#e35f36',
    false,
    ChainNameEnum.mainChainName,
    'ZEC',
    'maria.zec',
  );

  test('Tests that a typed name shows the no connection row, lists only saved contacts and sends nothing when the phone is offline', async () => {
    render(sendUi({ addressBook: [maria], offline: true, zcashMeCheck: true }));
    await settle();
    fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), 'mar');
    advance(700);
    await settle();
    expect(screen.getByTestId('send.result.name-offline')).toHaveTextContent(
      'send.name-offline',
      { exact: false },
    );
    expect(screen.getByTestId('send.result.contact.Maria')).toBeTruthy();
    advance(60_000);
    await settle();
    expect(mockResolve).not.toHaveBeenCalled();
    expect(mockLookup).not.toHaveBeenCalled();
    expect(mockReadPins).not.toHaveBeenCalled();
  });

  test('Tests that nothing is sent later when the network comes back, and a tap on the row looks the name up', async () => {
    const view = render(sendUi({ offline: true }));
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'maria.zec',
    );
    advance(700);
    await settle();
    expect(screen.getByTestId('send.result.name-offline')).toBeTruthy();
    view.rerender(sendUi({}));
    advance(60_000);
    await settle();
    expect(mockResolve).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('send.result.name-offline'));
    advance(700);
    await settle();
    expect(mockResolve).toHaveBeenCalledWith('maria.zec', expect.anything());
    expect(screen.getByTestId('send.result.name')).toBeTruthy();
  });
});

describe('Send check of the ZNS name in a request label', () => {
  const pasteRequest = async (
    label: string | undefined,
    setup?: Parameters<typeof sendUi>[0],
  ) => {
    render(sendUi(setup));
    await settle();
    const query = label ? `&label=${encodeURIComponent(label)}` : '';
    await act(async () => {
      fireEvent.changeText(
        screen.getByTestId('send.addressplaceholder'),
        `zcash:${MARIA}?amount=0.1${query}`,
      );
    });
    advance(700);
    await settle();
  };

  test('Tests that a label name ZNS points at the paid address shows a quiet match and leaves the button as it was, with private lookups on', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    await pasteRequest('maria.zec', { privateLookups: true });
    expect(mockResolve).toHaveBeenCalledWith('maria.zec', expect.anything(), {
      route: 'nym',
    });
    expect(screen.getByTestId('send.qr-label-match')).toBeTruthy();
    expect(screen.queryByTestId('send.qr-label-ack')).toBeNull();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that a label name that points elsewhere shows the red row and holds the review until the tick', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: 'u1someoneelse' });
    await pasteRequest('maria.zec', { privateLookups: true });
    expect(screen.getByTestId('send.qr-label-mismatch')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    fireEvent.press(screen.getByTestId('send.qr-label-ack'));
    await settle();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test.each([
    ['a trailing space', `${MARIA} `],
    ['the same address pasted again', MARIA],
  ])(
    'Tests that the red row and the hold stay when an edit leaves the same address in To: %s',
    async (_case, text) => {
      mockResolve.mockResolvedValue({ ok: true, address: 'u1someoneelse' });
      await pasteRequest('maria.zec', { privateLookups: true });
      expect(screen.getByTestId('send.qr-label-mismatch')).toBeTruthy();
      await act(async () => {
        fireEvent.changeText(
          screen.getByTestId('send.addressplaceholder'),
          text,
        );
      });
      advance(700);
      await settle();
      expect(screen.getByTestId('send.qr-label-mismatch')).toBeTruthy();
      expect(screen.getByTestId('send.button')).toBeDisabled();
    },
  );

  test('Tests that the row leaves once To holds another address', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: 'u1someoneelse' });
    await pasteRequest('maria.zec', { privateLookups: true });
    await act(async () => {
      fireEvent.changeText(
        screen.getByTestId('send.addressplaceholder'),
        'u1other00000000000000000000000000000000000',
      );
    });
    advance(700);
    await settle();
    expect(screen.queryByTestId(/send\.qr-label/)).toBeNull();
  });

  test('Tests that a name service that cannot be reached shows the yellow row, holds the review until the tick and offers to check again', async () => {
    mockResolve.mockResolvedValue({ ok: false, reason: 'mixnet' });
    await pasteRequest('maria.zec', { privateLookups: true });
    expect(screen.getByTestId('send.qr-label-unreachable')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    await act(async () => {
      fireEvent.press(screen.getByTestId('send.qr-label-check'));
    });
    await settle();
    expect(screen.getByTestId('send.qr-label-match')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that a label check whose open request got no answer shows the yellow row and holds the review until the tick, with private lookups off', async () => {
    mockResolve.mockResolvedValue({ ok: false, reason: 'network' });
    await pasteRequest('maria.zec');
    await act(async () => {
      fireEvent.press(screen.getByTestId('send.qr-label-check'));
    });
    await settle();
    expect(screen.getByTestId('send.qr-label-unreachable')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    fireEvent.press(screen.getByTestId('send.qr-label-ack'));
    await settle();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that with private lookups off the label name is not sent until the user presses Check', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    await pasteRequest('maria.zec');
    expect(mockResolve).not.toHaveBeenCalled();
    expect(screen.getByTestId('send.qr-label-unchecked')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    await act(async () => {
      fireEvent.press(screen.getByTestId('send.qr-label-check'));
    });
    await settle();
    expect(mockResolve).toHaveBeenCalledWith('maria.zec', expect.anything(), {
      route: 'clearnet',
    });
    expect(screen.getByTestId('send.qr-label-match')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that a label name nobody holds shows the red row and holds the review until the tick', async () => {
    mockResolve.mockResolvedValue({ ok: false, reason: 'not-found' });
    await pasteRequest('maria.zec', { privateLookups: true });
    expect(screen.getByTestId('send.qr-label-nobody')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    fireEvent.press(screen.getByTestId('send.qr-label-ack'));
    await settle();
    expect(screen.getByTestId('send.button')).toBeEnabled();
  });

  test('Tests that the review gets the label check with its route and answer time when the label was looked up', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: 'u1someoneelse' });
    await pasteRequest('maria.zec', { privateLookups: true });
    fireEvent.press(screen.getByTestId('send.qr-label-ack'));
    await settle();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    expect(reviewParams().label).toEqual({
      check: { kind: 'mismatch', alias: 'maria.zec' },
      route: 'nym',
      at: expect.any(Number),
    });
  });

  test('Tests that the review gets a label with no route and no answer time when the label was never looked up', async () => {
    await pasteRequest('maria.zec');
    fireEvent.press(screen.getByTestId('send.qr-label-ack'));
    await settle();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    expect(reviewParams().label).toEqual({
      check: { kind: 'unchecked', alias: 'maria.zec' },
    });
  });

  test('Tests that a request with no label or a plain label shows no row and sends no lookup', async () => {
    await pasteRequest(undefined, { privateLookups: true });
    expect(screen.queryByTestId(/send\.qr-label/)).toBeNull();
    await pasteRequest('Maria', { privateLookups: true });
    expect(screen.queryByTestId(/send\.qr-label/)).toBeNull();
    expect(mockResolve).not.toHaveBeenCalled();
  });

  test('Tests that a label written with a letter from another alphabet shows the red row with no lookup', async () => {
    await pasteRequest('\u043caria.zec', { privateLookups: true });
    expect(screen.getByTestId('send.qr-label-lookalike')).toBeTruthy();
    expect(mockResolve).not.toHaveBeenCalled();
    expect(screen.getByTestId('send.button')).toBeDisabled();
  });
});

describe('Send check of the ZNS name in the label of a zcash: link', () => {
  const OWN = mockAddresses[0].address;

  test.each([
    ['another address', MARIA],
    ["the wallet's own address", OWN],
  ])(
    'Tests that a link that opens Send on %s with a label name pointing elsewhere shows the red row and holds Review',
    async (_case, to) => {
      mockResolve.mockResolvedValue({ ok: true, address: 'u1someoneelse' });
      render(
        sendUi({ privateLookups: true, link: { to, label: 'aaron.zec' } }),
      );
      await settle();
      advance(700);
      await settle();
      expect(mockResolve).toHaveBeenCalledWith('aaron.zec', expect.anything(), {
        route: 'nym',
      });
      expect(screen.getByTestId('send.qr-label-mismatch')).toBeTruthy();
      expect(screen.getByTestId('send.button')).toBeDisabled();
    },
  );

  test('Tests that a link with a label name opens Send unchecked and held when private lookups are off', async () => {
    render(sendUi({ link: { to: MARIA, label: 'maria.zec' } }));
    await settle();
    expect(mockResolve).not.toHaveBeenCalled();
    expect(screen.getByTestId('send.qr-label-unchecked')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
  });
});

describe('Send with a typed name whose lookup got no answer', () => {
  test.each([
    [
      'the open request failed',
      'network',
      'send.result.name',
      'send.name-failed',
      false,
    ],
    [
      'the mixnet gave no answer',
      'mixnet',
      'send.result.name-mixnet',
      'send.name-mixnet',
      true,
    ],
  ])(
    'Tests that the name row says why, To gets no address and no review button shows when %s',
    async (_case, reason, testID, line, privateLookups) => {
      mockResolve.mockResolvedValue({ ok: false, reason });
      render(sendUi({ privateLookups }));
      await settle();
      fireEvent.changeText(
        screen.getByTestId('send.addressplaceholder'),
        'maria.zec',
      );
      advance(700);
      await settle();
      expect(screen.getByTestId(testID)).toHaveTextContent(line, {
        exact: false,
      });
      expect(screen.queryByText(MARIA)).toBeNull();
      expect(screen.queryByTestId('send.button')).toBeNull();
      expect(navigate).not.toHaveBeenCalledWith(
        Route.Confirm,
        expect.anything(),
      );
    },
  );
});

describe('Send with a found name the wallet paid before', () => {
  const OTHER = 'u1other00000000000000000000000000000000000';
  const paidTo = (txid: string, address: string): ValueTransferType => ({
    ...mockValueTransfers[0],
    txid,
    address,
  });
  const records = {
    ['a'.repeat(64)]: { name: 'maria', route: 'clearnet', at: 1 },
    ['b'.repeat(64)]: { name: 'maria', route: 'nym', at: 2 },
  };

  const typeName = async (valueTransfers: ValueTransferType[]) => {
    mockSentRecords.mockResolvedValue(records);
    render(sendUi({ valueTransfers }));
    await settle();
    fireEvent.changeText(
      screen.getByTestId('send.addressplaceholder'),
      'maria.zec',
    );
    advance(700);
    await settle();
  };

  test('Tests that the name row says the wallet always paid this name to the found address when every past payment to the name went there', async () => {
    await typeName([
      paidTo('a'.repeat(64), MARIA),
      paidTo('b'.repeat(64), MARIA),
    ]);
    expect(screen.getByTestId('send.result.name')).toHaveTextContent(
      'send.name-paid-same',
      { exact: false },
    );
  });

  test('Tests that the name row says the wallet paid this name to a different address when a past payment to the name went elsewhere', async () => {
    await typeName([
      paidTo('a'.repeat(64), MARIA),
      paidTo('b'.repeat(64), OTHER),
    ]);
    expect(screen.getByTestId('send.result.name')).toHaveTextContent(
      'send.name-paid-other',
      { exact: false },
    );
  });

  test('Tests that the name row says this is the first payment to the name when History holds none to it. The only sent payment there has no name record.', async () => {
    await typeName([paidTo('c'.repeat(64), MARIA)]);
    const row = screen.getByTestId('send.result.name');
    expect(row).toHaveTextContent('send.name-paid-first', { exact: false });
    expect(row).not.toHaveTextContent(/send\.name-paid-(same|other)/);
  });
});
