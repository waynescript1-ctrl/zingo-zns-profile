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
jest.mock('@app/services/CheckedOnlyImpl', () => ({
  readCheckedOnly: () => mockCheckedOnly(),
  onCheckedOnlyChange: () => () => undefined,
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
import { qrLabelClaim } from '@app/uris/qrLabel';
import { zcashMeCheckFor } from '@app/uris/zcashMeProfile';
import { ZNS } from 'zcashname-sdk';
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

const MARIA = 'u1maria00000000000000000000000000000000000';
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
  addLastSnackbar = jest.fn(),
}: {
  addLastSnackbar?: jest.Mock;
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
  state.valueTransfers = mockValueTransfers;
  state.addresses = mockAddresses;
  state.translate = (key: string): TranslateType => `${key} {name}`;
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
  state.addLastSnackbar = addLastSnackbar;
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

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockAnsweredAt.mockReturnValue(undefined);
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

const enc = (text: string) => Buffer.from(text).toString('base64url');
const field = () => screen.getByTestId('send.addressplaceholder');
const paste = async (text: string) => {
  await act(async () => {
    fireEvent.changeText(field(), text);
  });
  advance(700);
  await settle();
};
const request = (label: string) =>
  `zcash:${MARIA}?amount=0.1&label=${encodeURIComponent(label)}`;
/** Send refused the request: an error snack, and To keeps no part of it. */
const expectRefused = (snack: jest.Mock, key: string) => {
  expect(snack).toHaveBeenCalled();
  expect(JSON.stringify(snack.mock.calls)).toContain(key);
  expect(field().props.value ?? '').not.toContain(MARIA);
};

describe('Send under hostile request labels', () => {
  test.each([
    ['a zero-width space inside the name', 'maria\u200b.zec'],
    ['a right-to-left override in front', '\u202emaria.zec'],
    ['a combining mark on a letter', 'mari\u0301a.zec'],
    ['a direction isolate after the suffix', 'maria.zec\u2067'],
    ['a Cyrillic letter', 'm\u0430ria.zec'],
    ['a Cyrillic letter at position 0', '\u043caria.zec'],
  ])(
    'Tests that a label with %s is flagged and holds the review until the tick, and its name is never looked up',
    async (_case, label) => {
      render(sendUi({ privateLookups: true }));
      await settle();
      await paste(request(label));
      expect(screen.getByTestId('send.qr-label-lookalike')).toBeTruthy();
      expect(screen.queryByTestId('send.qr-label-match')).toBeNull();
      expect(mockResolve).not.toHaveBeenCalled();
      expect(screen.getByTestId('send.button')).toBeDisabled();
    },
  );

  test('Tests that the row writes the hidden characters of a label as code points, so a direction override cannot turn the row around', async () => {
    render(sendUi({ privateLookups: true }));
    await settle();
    await paste(request('\u202emaria.zec'));
    const row = screen.getByTestId('send.qr-label-lookalike');
    expect(row).toHaveTextContent(
      /send\.qr-label-lookalike \[U\+202E\]maria\.zec/,
    );
    expect(row).toHaveTextContent(/send\.lookalike-hidden/);
    expect(row).toHaveTextContent(/send\.lookalike-blocked/);
    expect(screen.queryByText(/\u202e/)).toBeNull();
  });

  test('Tests that a label over 512 characters is never looked up or shown as checked', async () => {
    render(sendUi({ privateLookups: true }));
    await settle();
    await paste(request(`${'a'.repeat(600)}.zec`));
    expect(mockResolve).not.toHaveBeenCalled();
    expect(screen.queryByTestId('send.qr-label-match')).toBeNull();
    expect(qrLabelClaim(`${'maria'.repeat(120)}.zec`).kind).not.toBe('name');
  });

  test('Tests that a request with two label params is refused whole', async () => {
    const snack = jest.fn();
    render(sendUi({ addLastSnackbar: snack }));
    await settle();
    await paste(`zcash:${MARIA}?amount=0.1&label=maria.zec&label=bob.zec`);
    expectRefused(snack, 'uris.duplicateparameter');
    expect(mockResolve).not.toHaveBeenCalled();
  });

  test('Tests that a label next to a second payment address is refused whole', async () => {
    const snack = jest.fn();
    render(sendUi({ addLastSnackbar: snack }));
    await settle();
    await paste(
      `zcash:${MARIA}?amount=0.1&label=maria.zec&address.1=u1other00000000000000&amount.1=1`,
    );
    expectRefused(snack, 'uris.multiple-payments');
  });

  test('Tests that a label claiming a saved name with rn for m at position 0 names that contact', async () => {
    const maria = new AddressBookFileClass(
      'maria',
      'u1savedmaria000000000000000000',
      '#e35f36',
      false,
      ChainNameEnum.mainChainName,
      'ZEC',
    );
    mockResolve.mockResolvedValue({ ok: true, address: MARIA });
    render(sendUi({ addressBook: [maria], privateLookups: true }));
    await settle();
    await paste(request('rnaria.zec'));
    expect(screen.getByTestId('send.contact-twin')).toBeTruthy();
  });

  test('Tests that only checked recipients holds a request whose label was not checked', async () => {
    mockCheckedOnly.mockResolvedValue(true);
    render(sendUi());
    await settle();
    await paste(request('maria.zec'));
    expect(screen.getByTestId('send.qr-label-unchecked')).toBeTruthy();
    expect(screen.getByTestId('send.checked-only')).toBeTruthy();
    expect(screen.getByTestId('send.button')).toBeDisabled();
    fireEvent.press(screen.getByTestId('send.qr-label-ack'));
    await settle();
    expect(screen.getByTestId('send.button')).toBeDisabled();
  });
});

describe('Send under hostile AQ1 memos', () => {
  test.each([
    [
      'memo in plain text, not base64url',
      'AQ1|baspana-almaty|7KQ2M9XD|hi',
      'uris.base64',
    ],
    [
      'memo over 512 bytes',
      enc(`AQ1|baspana-almaty|7KQ2M9XD|${'x'.repeat(600)}`),
      'uris.memo-too-long',
    ],
    [
      'memo with a stray padding character',
      `${enc('AQ1|x|7KQ2M9XD|hi')}=`,
      'uris.base64',
    ],
  ])(
    'Tests that a request with a %s is refused and fills neither To nor the memo',
    async (_case, memo, key) => {
      const snack = jest.fn();
      render(sendUi({ addLastSnackbar: snack }));
      await settle();
      await paste(`zcash:${MARIA}?amount=0.1&memo=${memo}`);
      expectRefused(snack, key);
      expect(screen.queryByTestId('send.aq1-uri')).toBeNull();
    },
  );
});

describe('Send under hostile name answers', () => {
  test('Tests that a name that points to a transparent address says its payments are public', async () => {
    mockResolve.mockResolvedValue({
      ok: true,
      address: 't1Xyz000000000000000000000000000000',
    });
    render(sendUi());
    await settle();
    await paste('maria.zec');
    expect(screen.getByText(/send\.name-public/)).toBeTruthy();
  });

  test('Tests that the resolver drops a testnet address a mainnet name answers with', async () => {
    const real = jest.requireActual('@app/uris/resolveZnsName');
    real.clearZnsCache();
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: 'utest1testnetaddress' } as never);
    await expect(
      real.resolveZnsName('maria.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'network' });
    real.clearZnsCache();
  });

  test('Tests that a Zcash.me address that differs from the paid one only by letter case is another address', () => {
    const profile = {
      username: 'maria',
      address: MARIA.toUpperCase(),
      addressVerified: true,
      links: [],
    };
    expect(
      zcashMeCheckFor('maria', { kind: 'profile', profile } as never, MARIA)
        .kind,
    ).toBe('other-address');
  });

  test('Tests that a name answer that arrives after To changed is never applied', async () => {
    let answer: (value: unknown) => void = () => {};
    mockResolve.mockReturnValue(
      new Promise(resolve => {
        answer = resolve;
      }),
    );
    render(sendUi());
    await settle();
    await paste('maria.zec');
    await paste('u1typedbyhand0000000000000000000000');
    await act(async () => {
      answer({ ok: true, address: 'u1attacker000000000000000000000' });
    });
    await settle();
    expect(screen.queryByTestId('send.result.name')).toBeNull();
    expect(screen.queryByText(/u1attacker/)).toBeNull();
    fireEvent.press(screen.getByTestId('send.button'));
    await settle();
    expect(reviewParams().sendPageState.toaddr.to).toBe(
      'u1typedbyhand0000000000000000000000',
    );
  });
});

describe('A pasted address that a contact holds', () => {
  const saved = (znsAlias?: string) =>
    new AddressBookFileClass(
      'Maria',
      MARIA,
      '#e35f36',
      false,
      ChainNameEnum.mainChainName,
      'ZEC',
      znsAlias,
    );

  test('Tests that a pasted address equal to a saved contact address shows the contact name in To when the contact has no ZNS name. Nothing is looked up.', async () => {
    render(sendUi({ addressBook: [saved()] }));
    await settle();
    await paste(MARIA);
    expect(screen.getByTestId('send.token')).toHaveTextContent(/Maria/);
    expect(screen.queryByTestId('send.address.contact-name')).toBeNull();
    expect(mockResolve).not.toHaveBeenCalled();
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that a pasted address equal to the address saved from a ZNS name shows the contact name and the name in To. Nothing is looked up.', async () => {
    render(sendUi({ addressBook: [saved('maria.zcash')] }));
    await settle();
    await paste(MARIA);
    expect(screen.getByTestId('send.token')).toHaveTextContent(/Maria/);
    expect(screen.getByTestId('send.address.contact-name')).toHaveTextContent(
      'send.address-of-contact maria.zcash',
    );
    expect(mockResolve).not.toHaveBeenCalled();
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that a pasted address one character away from a saved contact address shows no contact name', async () => {
    render(sendUi({ addressBook: [saved('maria.zcash')] }));
    await settle();
    await paste(`${MARIA.slice(0, -1)}1`);
    expect(screen.queryByTestId('send.token')).toBeNull();
    expect(screen.queryByTestId('send.address.contact-name')).toBeNull();
  });
});

describe('Two Send screens in a row', () => {
  const BOB = 'u1bob00000000000000000000000000000000000000';

  test('Tests that the answer of a lookup started on a closed Send screen never fills the next one when it arrives late. The next screen shows only the answer for its own name.', async () => {
    const answers = new Map<
      string,
      (found: { ok: true; address: string }) => void
    >();
    mockResolve.mockImplementation(
      (alias: string) =>
        new Promise(done => {
          answers.set(alias, done);
        }),
    );
    const first = render(sendUi());
    await settle();
    await paste('maria.zec');
    expect(answers.has('maria.zec')).toBe(true);
    first.unmount();

    render(sendUi());
    await settle();
    await paste('bob.zec');
    expect(answers.has('bob.zec')).toBe(true);

    await act(async () => {
      answers.get('maria.zec')?.({ ok: true, address: MARIA });
    });
    await settle();
    const waiting = screen.getByTestId('send.result.name');
    expect(waiting).toHaveTextContent('bob.zec', { exact: false });
    expect(waiting).toHaveTextContent('send.name-looking', { exact: false });
    expect(screen.queryByText(/maria\.zec/)).toBeNull();
    expect(JSON.stringify(screen.toJSON())).not.toContain(
      Utils.trimToSmall(MARIA, 6),
    );

    await act(async () => {
      answers.get('bob.zec')?.({ ok: true, address: BOB });
    });
    await settle();
    expect(screen.getByTestId('send.result.name')).toHaveTextContent(
      'bob.zec',
      { exact: false },
    );
    expect(JSON.stringify(screen.toJSON())).not.toContain(
      Utils.trimToSmall(MARIA, 6),
    );
  });
});

describe('A name typed in capitals', () => {
  test.each(['MARIA.ZEC', 'Maria.Zcash'])(
    'Tests that %s is looked up once and in lower case when typed on Send. The row shows the lower-case name.',
    async typed => {
      render(sendUi());
      await settle();
      await paste(typed);
      expect(mockResolve).toHaveBeenCalledTimes(1);
      expect(mockResolve.mock.calls[0][0]).toBe(typed.toLowerCase());
      expect(screen.getByTestId('send.result.name')).toHaveTextContent(
        typed.toLowerCase(),
        { exact: false },
      );
    },
  );
});
