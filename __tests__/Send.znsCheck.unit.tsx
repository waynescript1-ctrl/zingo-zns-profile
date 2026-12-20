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

const mockRecordName = jest.fn();
jest.mock('@app/services/ZnsSentImpl', () => ({
  ...jest.requireActual('@app/services/ZnsSentImpl'),
  recordZnsSent: (...args: unknown[]) => mockRecordName(...args),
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

/**
 * The Confirm screen holds the confirm handler of the render that opened it.
 * These tests change the app state after that render and then confirm.
 */

import AddressBookFileImpl from '@app/services/AddressBookFileImpl';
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
import { pinOf } from '@app/uris/znsPin';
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
import { watchConsole } from '../__mocks__/consoleQuiet';

watchConsole(['pepe', 'maria', 'bob.zec', 'bob.zcash']);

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
const navigate = mockNavigation.navigate as jest.Mock;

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

const translate = (key: string): TranslateType => key;

const online = mockOnline;

// The state that LoadedApp holds. `sendPermitNow` reads it at call time.
let appState = online;

const setAddressBook = jest.fn();

const sendUi = (
  inputs: SendPermitInputs,
  sendTransaction: jest.Mock,
  addLastSnackbar: jest.Mock,
  zcashMeCheck = true,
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
  state.zcashMeCheck = zcashMeCheck;
  return (
    <ContextAppLoadedProvider value={state}>
      <Send {...makeDrawerProps()} />
    </ContextAppLoadedProvider>
  );
};

// Presses Send on a valid form and returns what the Confirm screen's button
// does: deliver the confirmation to the form beneath it. The button enables
// only once the address check, the fee proposal and the spendable balance
// settle, which on a cold CI runner can take longer than waitFor's default
// second.
const openConfirmScreen = async (view: ReturnType<typeof render>) => {
  const sendButton = await waitFor(() => view.getByTestId('send.button'), {
    timeout: 5000,
  });
  fireEvent.press(sendButton);
  await waitFor(() => {
    const call = navigate.mock.calls.find(([route]) => route === Route.Confirm);
    expect(call).toBeDefined();
  });
  return async () => {
    await act(async () => {
      deliver('send.confirm', '');
    });
  };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockLookup.mockResolvedValue({ kind: 'not-found' });
  mockReadPins.mockResolvedValue({});
  mockPin.mockResolvedValue({});
  mockRecordSent.mockResolvedValue(undefined);
  mockRecordName.mockResolvedValue(undefined);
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

const sent = { kind: 'sent', receipt: 'txid' };

describe('Send ZNS name check', () => {
  test('Tests that the review does not open when nobody holds the name of the contact any more', async () => {
    mockRecheck.mockResolvedValue({ kind: 'gone', alias: 'pepe.zec' });
    const addLastSnackbar = jest.fn();
    const view = render(sendUi(online, jest.fn(), addLastSnackbar));
    layoutSend();
    const sendButton = await waitFor(() => view.getByTestId('send.button'), {
      timeout: 5000,
    });
    await act(async () => {
      fireEvent.press(sendButton);
    });
    await waitFor(() =>
      expect(addLastSnackbar).toHaveBeenCalledWith(
        'send.zns-gone',
        expect.anything(),
      ),
    );
    expect(
      navigate.mock.calls.find(([route]) => route === Route.Confirm),
    ).toBeUndefined();
  });

  test('Tests that the review does not open and the field takes the new address when a typed name moved since the lookup', async () => {
    mockRecheck.mockResolvedValue({
      kind: 'moved',
      alias: 'maria.zec',
      address: 'u1moved',
    });
    const addLastSnackbar = jest.fn();
    const view = render(sendUi(online, jest.fn(), addLastSnackbar));
    layoutSend();
    const sendButton = await waitFor(() => view.getByTestId('send.button'), {
      timeout: 5000,
    });
    await act(async () => {
      fireEvent.press(sendButton);
    });
    await waitFor(() =>
      expect(addLastSnackbar).toHaveBeenCalledWith(
        'send.zns-moved',
        expect.anything(),
      ),
    );
    expect(
      navigate.mock.calls.find(([route]) => route === Route.Confirm),
    ).toBeUndefined();
  });

  test('Tests that the payment goes to the new address and the contact follows it when the owner moved the name', async () => {
    const check = {
      kind: 'changed',
      alias: 'pepe.zec',
      previous: sendPageState.toaddr.to,
      address: 'u1new',
    };
    mockRecheck.mockResolvedValue(check);
    const followed = [{ label: 'Pepe' }];
    const follow = jest
      .spyOn(AddressBookFileImpl, 'followZnsAlias')
      .mockResolvedValue(followed as never);
    const sendTransaction = jest.fn().mockResolvedValue(sent);
    const view = render(sendUi(online, sendTransaction, jest.fn()));
    layoutSend();
    const confirm = await openConfirmScreen(view);
    const [, params] = navigate.mock.calls.find(
      ([route]) => route === Route.Confirm,
    );
    expect(params.znsCheck).toEqual(check);
    expect(params.sendPageState.toaddr.to).toBe('u1new');
    await confirm();
    await waitFor(() =>
      expect(follow).toHaveBeenCalledWith(
        online.server.chainName,
        'pepe.zec',
        'u1new',
      ),
    );
    expect(setAddressBook).toHaveBeenCalledWith(followed);
  });

  test('Tests that the review gets the Zcash.me profile of the name the payment goes to on mainnet', async () => {
    mockRecheck.mockResolvedValue({
      kind: 'current',
      alias: 'pepe.zec',
      address: sendPageState.toaddr.to,
    });
    const profile = {
      username: 'pepe',
      address: sendPageState.toaddr.to,
      addressVerified: true,
      links: [],
    };
    mockLookup.mockResolvedValue({ kind: 'profile', profile });
    const view = render(sendUi(online, jest.fn(), jest.fn()));
    layoutSend();
    await openConfirmScreen(view);
    const [, params] = navigate.mock.calls.find(
      ([route]) => route === Route.Confirm,
    );
    expect(mockLookup).toHaveBeenCalledWith('pepe', {
      signal: expect.any(AbortSignal),
    });
    expect(params.zcashMe).toEqual({ kind: 'verified', profile });
  });

  test('Tests that Zcash.me gets no request and the review gets no note when the user turned the check off', async () => {
    mockRecheck.mockResolvedValue({
      kind: 'current',
      alias: 'pepe.zec',
      address: sendPageState.toaddr.to,
    });
    const view = render(sendUi(online, jest.fn(), jest.fn(), false));
    layoutSend();
    await openConfirmScreen(view);
    const [, params] = navigate.mock.calls.find(
      ([route]) => route === Route.Confirm,
    );
    expect(mockLookup).not.toHaveBeenCalled();
    expect(params.zcashMe).toBeUndefined();
  });

  test('Tests that Zcash.me is never asked when the payment has no ZNS name', async () => {
    mockRecheck.mockResolvedValue({ kind: 'none' });
    const view = render(sendUi(online, jest.fn(), jest.fn()));
    layoutSend();
    await openConfirmScreen(view);
    const [, params] = navigate.mock.calls.find(
      ([route]) => route === Route.Confirm,
    );
    expect(mockLookup).not.toHaveBeenCalled();
    expect(params.zcashMe).toBeUndefined();
  });

  test('Tests that the Zcash.me lookup stops and the review never opens when Send unmounts during the lookup', async () => {
    mockRecheck.mockResolvedValue({
      kind: 'current',
      alias: 'pepe.zec',
      address: sendPageState.toaddr.to,
    });
    const signals: AbortSignal[] = [];
    mockLookup.mockImplementation(
      (_name: string, { signal }: { signal: AbortSignal }) => {
        signals.push(signal);
        return new Promise(resolve =>
          signal.addEventListener('abort', () => resolve({ kind: 'aborted' })),
        );
      },
    );
    const view = render(sendUi(online, jest.fn(), jest.fn()));
    layoutSend();
    const sendButton = await waitFor(() => view.getByTestId('send.button'), {
      timeout: 5000,
    });
    fireEvent.press(sendButton);
    await waitFor(() => expect(signals).toHaveLength(1));
    view.unmount();
    expect(signals[0].aborted).toBe(true);
    await act(async () => {});
    expect(
      navigate.mock.calls.find(([route]) => route === Route.Confirm),
    ).toBeUndefined();
  });

  test('Tests that the review never opens and the button leaves the checking state when the recipient changes during the name check', async () => {
    let finish: (check: unknown) => void = () => {};
    mockRecheck.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    const view = render(sendUi(online, jest.fn(), jest.fn()));
    layoutSend();
    const sendButton = await waitFor(() => view.getByTestId('send.button'), {
      timeout: 5000,
    });
    fireEvent.press(sendButton);
    await waitFor(() => expect(mockRecheck).toHaveBeenCalled());
    await waitFor(() => view.getByText('send.zns-checking'));
    fireEvent.changeText(
      view.getByTestId('send.addressplaceholder'),
      'u1other',
    );
    await act(async () => {
      finish({
        kind: 'current',
        alias: 'pepe.zec',
        address: sendPageState.toaddr.to,
      });
    });
    expect(
      navigate.mock.calls.find(([route]) => route === Route.Confirm),
    ).toBeUndefined();
    expect(mockLookup).not.toHaveBeenCalled();
    expect(view.queryByText('send.zns-checking')).toBeNull();
  });

  test('Tests that the review button stays disabled and a second press starts no second check when the name check is in flight', async () => {
    let finish: (check: unknown) => void = () => {};
    mockRecheck.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    const view = render(sendUi(online, jest.fn(), jest.fn()));
    layoutSend();
    const sendButton = await waitFor(() => view.getByTestId('send.button'), {
      timeout: 5000,
    });
    fireEvent.press(sendButton);
    await waitFor(() => view.getByText('send.zns-checking'));
    const busy = view.getByText('send.zns-checking');
    expect(
      view.queryByTestId('send.button') ??
        view.getByTestId('send.button-disabled'),
    ).toBeDisabled();
    fireEvent.press(busy);
    await act(async () => {});
    expect(mockRecheck).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish({ kind: 'none' });
    });
  });

  describe('pins', () => {
    const to = sendPageState.toaddr.to;
    const profile = {
      username: 'pepe',
      address: to,
      addressVerified: true,
      links: [],
    };
    const reviewParams = () =>
      navigate.mock.calls.find(([route]) => route === Route.Confirm)[1];

    beforeEach(() => {
      mockRecheck.mockResolvedValue({
        kind: 'current',
        alias: 'pepe.zec',
        address: to,
      });
      mockLookup.mockResolvedValue({ kind: 'profile', profile });
    });

    test('Tests that the review gets a changed pin when the name pointed to another address at the last payment', async () => {
      mockReadPins.mockResolvedValue({ pepe: pinOf('u1old') });
      const view = render(sendUi(online, jest.fn(), jest.fn()));
      layoutSend();
      await openConfirmScreen(view);
      expect(reviewParams().znsPin).toEqual({ kind: 'changed', name: 'pepe' });
    });

    test('Tests that the review gets an unpinned check when the name was never paid', async () => {
      const view = render(sendUi(online, jest.fn(), jest.fn()));
      layoutSend();
      await openConfirmScreen(view);
      expect(reviewParams().znsPin).toEqual({ kind: 'unpinned' });
    });

    test('Tests that the review opens with an unpinned check when the pins cannot be read', async () => {
      mockReadPins.mockRejectedValue(new Error('storage'));
      const view = render(sendUi(online, jest.fn(), jest.fn()));
      layoutSend();
      await openConfirmScreen(view);
      expect(reviewParams().znsPin).toEqual({ kind: 'unpinned' });
    });

    test('Tests that a sent payment pins the address when the Zcash.me profile held it', async () => {
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() =>
        expect(mockPin).toHaveBeenCalledWith('pepe', to, undefined),
      );
    });

    test('Tests that a sent payment pins and records the name it was confirmed for when another review opens during the send', async () => {
      let settle: (receipt: unknown) => void = () => {};
      const sendTransaction = jest.fn().mockReturnValue(
        new Promise(resolve => {
          settle = resolve;
        }),
      );
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() => expect(sendTransaction).toHaveBeenCalled());
      navigate.mockClear();
      mockRecheck.mockResolvedValue({
        kind: 'current',
        alias: 'bob.zec',
        address: to,
      });
      mockLookup.mockResolvedValue({
        kind: 'profile',
        profile: { ...profile, username: 'bob' },
      });
      await openConfirmScreen(view);
      expect(reviewParams().zcashMe.profile.username).toBe('bob');
      await act(async () => {
        settle(sent);
      });
      await waitFor(() => expect(mockPin).toHaveBeenCalled());
      expect(mockPin.mock.calls).toEqual([['pepe', to]]);
      expect(mockRecordSent).toHaveBeenCalledWith(expect.any(Array), {
        kind: 'verified',
        username: 'pepe',
      });
    });

    test('Tests that the send completes when the pin cannot be written', async () => {
      mockPin.mockRejectedValue(new Error('storage'));
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() => expect(mockPin).toHaveBeenCalled());
      await waitFor(() =>
        expect(
          navigate.mock.calls.some(
            ([route, params]) =>
              route === Route.Computing && params?.phase !== 'failed',
          ),
        ).toBe(true),
      );
    });

    test('Tests that a sent payment pins the address it went to whatever Zcash.me said. The user saw the note and chose to pay.', async () => {
      for (const lookup of [
        { kind: 'profile', profile: { ...profile, address: 'u1elsewhere' } },
        { kind: 'not-found' },
        { kind: 'network' },
      ]) {
        mockPin.mockClear();
        mockLookup.mockResolvedValue(lookup);
        const sendTransaction = jest.fn().mockResolvedValue(sent);
        const view = render(sendUi(online, sendTransaction, jest.fn()));
        layoutSend();
        const confirm = await openConfirmScreen(view);
        await confirm();
        await waitFor(() =>
          expect(mockPin).toHaveBeenCalledWith('pepe', to, undefined),
        );
        view.unmount();
        navigate.mockClear();
      }
    });

    test('Tests that a sent payment pins the address it went to when the user turned the Zcash.me check off', async () => {
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn(), false));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() =>
        expect(mockPin).toHaveBeenCalledWith('pepe', to, undefined),
      );
      expect(mockRecordSent).not.toHaveBeenCalled();
    });

    test('Tests that the pins are never read when the payment has no ZNS name', async () => {
      mockRecheck.mockResolvedValue({ kind: 'none' });
      const view = render(sendUi(online, jest.fn(), jest.fn()));
      layoutSend();
      await openConfirmScreen(view);
      expect(mockReadPins).not.toHaveBeenCalled();
      expect(reviewParams().znsPin).toBeUndefined();
    });

    test('Tests that a sent payment records its Zcash.me outcome under its txids', async () => {
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() =>
        expect(mockRecordSent).toHaveBeenCalledWith(expect.any(Array), {
          kind: 'verified',
          username: 'pepe',
        }),
      );
    });

    test('Tests that the send completes when the Zcash.me record cannot be written', async () => {
      mockRecordSent.mockRejectedValue(new Error('storage'));
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() => expect(mockRecordSent).toHaveBeenCalled());
      await waitFor(() =>
        expect(
          navigate.mock.calls.some(
            ([route, params]) =>
              route === Route.Computing && params?.phase !== 'failed',
          ),
        ).toBe(true),
      );
    });

    test('Tests that a sent payment keeps the name, the route of its check and the time under its txids and no address', async () => {
      mockRecheck.mockResolvedValue({
        kind: 'current',
        alias: 'pepe.zec',
        address: to,
        via: 'nym',
      });
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() => expect(mockRecordName).toHaveBeenCalled());
      const [txids, record] = mockRecordName.mock.calls[0];
      expect(txids).toEqual(['txid']);
      expect(record).toEqual({
        name: 'pepe',
        route: 'nym',
        at: expect.any(Number),
      });
      expect(JSON.stringify(record)).not.toContain(to);
    });

    test('Tests that a sent payment whose name lookup went over the clear net records that route', async () => {
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() =>
        expect(mockRecordName).toHaveBeenCalledWith(['txid'], {
          name: 'pepe',
          route: 'clearnet',
          at: expect.any(Number),
        }),
      );
    });

    test('Tests that a payment without a ZNS name keeps no name record', async () => {
      mockRecheck.mockResolvedValue({ kind: 'none' });
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() => expect(sendTransaction).toHaveBeenCalled());
      await act(async () => {});
      expect(mockRecordName).not.toHaveBeenCalled();
    });

    test('Tests that the send completes when the name record cannot be written', async () => {
      mockRecordName.mockRejectedValue(new Error('storage'));
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() => expect(mockRecordName).toHaveBeenCalled());
      await waitFor(() =>
        expect(
          navigate.mock.calls.some(
            ([route, params]) =>
              route === Route.Computing && params?.phase !== 'failed',
          ),
        ).toBe(true),
      );
    });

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
      'Tests that a send whose backend %s pins nothing and records no name or profile. The sending screen shows the failure.',
      async (_how, attempt) => {
        const sendTransaction = jest.fn(attempt);
        const view = render(sendUi(online, sendTransaction, jest.fn()));
        layoutSend();
        const confirm = await openConfirmScreen(view);
        await confirm();
        await waitFor(() =>
          expect(
            navigate.mock.calls.some(
              ([route, params]) =>
                route === Route.Computing && params?.phase === 'failed',
            ),
          ).toBe(true),
        );
        expect(mockPin).not.toHaveBeenCalled();
        expect(mockRecordName).not.toHaveBeenCalled();
        expect(mockRecordSent).not.toHaveBeenCalled();
      },
    );

    test('Tests that a payment records nothing when Zcash.me had no profile', async () => {
      mockLookup.mockResolvedValue({ kind: 'not-found' });
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      const view = render(sendUi(online, sendTransaction, jest.fn()));
      layoutSend();
      const confirm = await openConfirmScreen(view);
      await confirm();
      await waitFor(() => expect(sendTransaction).toHaveBeenCalled());
      expect(mockRecordSent).not.toHaveBeenCalled();
    });
  });
});

describe('A review left open for five minutes', () => {
  const FIVE_MINUTES = 5 * 60 * 1000;
  const current = {
    kind: 'current',
    alias: 'maria.zec',
    address: sendPageState.toaddr.to,
  };

  /** Opens the review at the real time and confirms it `waited` ms later. */
  const confirmAfter = async (
    waited: number,
    sendTransaction: jest.Mock,
  ): Promise<void> => {
    const view = render(sendUi(online, sendTransaction, jest.fn()));
    layoutSend();
    const confirm = await openConfirmScreen(view);
    const opened = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(opened + waited);
    await confirm();
  };

  const failedText = () =>
    navigate.mock.calls.find(
      ([route, params]) =>
        route === Route.Computing && params?.phase === 'failed',
    )?.[1]?.failure?.text;

  test('Tests that the payment is not sent and the sending screen says the name moved when the name points elsewhere after the review stood open five minutes', async () => {
    mockRecheck
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce({ ...current, kind: 'moved', address: 'u1moved' });
    const sendTransaction = jest.fn().mockResolvedValue(sent);
    await confirmAfter(FIVE_MINUTES, sendTransaction);
    await waitFor(() => expect(failedText()).toBe('send.zns-moved'));
    expect(mockRecheck).toHaveBeenCalledTimes(2);
    expect(sendTransaction).not.toHaveBeenCalled();
  });

  test('Tests that the payment is not sent and the sending screen says nobody holds the name when the name was released after the review stood open five minutes', async () => {
    mockRecheck
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce({ kind: 'gone', alias: 'maria.zec' });
    const sendTransaction = jest.fn().mockResolvedValue(sent);
    await confirmAfter(FIVE_MINUTES + 60_000, sendTransaction);
    await waitFor(() => expect(failedText()).toBe('send.zns-gone'));
    expect(sendTransaction).not.toHaveBeenCalled();
  });

  test.each([
    ['still points to the reviewed address', current],
    ['cannot be checked', { kind: 'unchecked', alias: 'maria.zec' }],
  ])(
    'Tests that the payment goes to the reviewed address when the name %s after the review stood open five minutes',
    async (_label, answer) => {
      mockRecheck.mockResolvedValueOnce(current).mockResolvedValueOnce(answer);
      const sendTransaction = jest.fn().mockResolvedValue(sent);
      await confirmAfter(FIVE_MINUTES, sendTransaction);
      await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));
      expect(sendTransaction.mock.calls[0][0].toaddr.to).toBe(
        sendPageState.toaddr.to,
      );
      expect(mockRecheck).toHaveBeenCalledTimes(2);
    },
  );

  test('Tests that the payment is sent with no second lookup when the review was confirmed within five minutes', async () => {
    mockRecheck.mockResolvedValue(current);
    const sendTransaction = jest.fn().mockResolvedValue(sent);
    await confirmAfter(FIVE_MINUTES - 1_000, sendTransaction);
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));
    expect(mockRecheck).toHaveBeenCalledTimes(1);
  });

  test('Tests that a payment with no name sends with no lookup when the review stood open five minutes', async () => {
    mockRecheck.mockResolvedValue({ kind: 'none' });
    const sendTransaction = jest.fn().mockResolvedValue(sent);
    await confirmAfter(FIVE_MINUTES * 2, sendTransaction);
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));
    expect(mockRecheck).toHaveBeenCalledTimes(1);
  });
});
