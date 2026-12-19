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

const mockReadPins = jest.fn();
const mockPin = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: () => mockReadPins(),
  pinZnsAddress: (...args: unknown[]) => mockPin(...args),
}));

jest.mock('@app/services/ZcashMeSentImpl', () => ({
  ...jest.requireActual('@app/services/ZcashMeSentImpl'),
  recordSentZcashMe: async () => undefined,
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
 * Send with the private ZNS lookup: the real resolver reads the registry the
 * SDK stub lists, and the real Zcash.me lookup runs against a fetch stub.
 */

import 'react-native';
import React from 'react';
import { ZNS } from 'zcashname-sdk';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import Send from '@screens/Send';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, SendPageStateClass, ToAddrClass } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { deliver } from '@app/navigation/results';
import { clearZnsCache } from '@app/uris/resolveZnsName';
import { clearZcashMeCache } from '@app/uris/zcashMeProfile';
import { pinFingerprint } from '@app/uris/znsPin';
import { checkOwnName } from '@app/uris/nameSelfCheck';
import Utils from '@app/utils';
import RPCModule from '@app/RPCModule';
import { sendPermit } from '@app/walletBackend/transforms/sendPermit';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';

const NOW = 'u1pepenow0000000000000000000000000000000000';
const OLD = 'u1pepeold0000000000000000000000000000000000';

const navigate = mockNavigation.navigate as jest.Mock;
const fetchMock = jest.fn();
let listing: jest.SpyInstance;
let resolveOne: jest.SpyInstance;

const sendUi = (zcashMeCheck: boolean, sendTransaction = jest.fn()) => {
  const sendPageState = new SendPageStateClass(new ToAddrClass(0));
  sendPageState.toaddr.amount = '0.1';
  return (
    <ContextAppLoadedProvider
      value={{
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
        addressBook: [],
        biometrics: false,
        zcashMeCheck,
      }}
    >
      <Send
        navigation={mockNavigation}
        route={{ key: 'Key-1', name: Route.Send, params: undefined }}
      />
    </ContextAppLoadedProvider>
  );
};

/** Types `text` into To. */
const typeName = async (text: string) => {
  fireEvent(screen.getByTestId('send.container'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  });
  const field = await waitFor(
    () => screen.getAllByTestId('send.addressplaceholder')[0],
  );
  fireEvent.changeText(field, text);
};

/** Types `pepe.zec` into To and picks the name the registry resolves. */
const pickPepe = async () => {
  await typeName('pepe.zec');
  const row = await waitFor(
    () => {
      expect(screen.getByText(/pepe\.zec/)).toBeTruthy();
      expect(listing).toHaveBeenCalled();
      return screen.getByTestId('send.result.name');
    },
    { timeout: 3000 },
  );
  fireEvent.press(row);
};

const reviewParams = () =>
  navigate.mock.calls.find(([route]) => route === Route.Confirm)?.[1];

const openReview = async () => {
  const button = await waitFor(() => screen.getByTestId('send.button'), {
    timeout: 5000,
  });
  await waitFor(() => expect(button).toBeEnabled(), { timeout: 5000 });
  fireEvent.press(button);
  await waitFor(() => expect(reviewParams()).toBeDefined(), {
    timeout: 5000,
  });
};

const profileAnswer = (address: string) => ({
  status: 200,
  headers: {
    get: (name: string) =>
      name === 'content-type' ? 'application/json' : null,
  },
  text: async () => JSON.stringify({ address, address_verified: true }),
});

beforeEach(() => {
  jest.clearAllMocks();
  clearZnsCache();
  clearZcashMeCache();
  global.fetch = fetchMock;
  fetchMock.mockResolvedValue(profileAnswer(NOW));
  mockReadPins.mockResolvedValue({});
  mockPin.mockResolvedValue({});
  listing = jest
    .spyOn(ZNS.prototype, 'listAllRegistrations')
    .mockResolvedValue([{ name: 'pepe', address: NOW }] as never);
  resolveOne = jest.spyOn(ZNS.prototype, 'resolveName');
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

/** The requests that carry the typed name, to any host. */
const requestsWithName = () =>
  [
    ...fetchMock.mock.calls.map(([url]) => String(url)),
    ...listing.mock.calls.map(args => JSON.stringify(args)),
  ].filter(text => text.includes('pepe'));

describe('Send with the private ZNS lookup', () => {
  test('Tests that the typed name reaches no server when the user turned the Zcash.me check off. The registry download carries only page offsets.', async () => {
    render(sendUi(false));
    await pickPepe();
    await act(async () => {
      await new Promise(done => setTimeout(done, 600));
    });
    expect(listing).toHaveBeenCalledWith(500, 0);
    expect(resolveOne).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(requestsWithName()).toEqual([]);
  });

  test('Tests that the typed name reaches Zcash.me alone when the check is on. The ZNS indexer sees only the registry download.', async () => {
    render(sendUi(true));
    await pickPepe();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled(), {
      timeout: 3000,
    });
    expect(resolveOne).not.toHaveBeenCalled();
    expect(requestsWithName()).toEqual(['https://zcash.me/api/lookup/pepe']);
  });

  test('Tests that a pasted name with zero-width characters, upper case and a closing dot resolves from the downloaded registry when the Zcash.me check is off', async () => {
    render(sendUi(false));
    await typeName('\u200BPepe.ZEC.');
    await waitFor(
      () => {
        expect(listing).toHaveBeenCalledWith(500, 0);
        expect(screen.getByTestId('send.result.name')).toHaveTextContent(
          /pepe\.zec/,
        );
      },
      { timeout: 3000 },
    );
    expect(resolveOne).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(requestsWithName()).toEqual([]);
  });

  test('Tests that a name with a letter from another alphabet downloads nothing and reaches no server when the user types it', async () => {
    render(sendUi(true));
    await typeName('p\u0435pe.zec');
    await waitFor(() =>
      expect(screen.getByTestId('send.result.name-lookalike')).toBeTruthy(),
    );
    await act(async () => {
      await new Promise(done => setTimeout(done, 600));
    });
    expect(listing).not.toHaveBeenCalled();
    expect(resolveOne).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    ['a unified address', 'u1qv3nfl2t6ymzez9jwpxd6v8wk2c3r6h0yuh9g4d5xws2'],
    ['a transparent address', 't1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU'],
    ['a Sapling address', 'zs1q8hzmyr9u2l0f5t8lfz4c6jwz0ac6xsj4mpnkxq0d7k'],
    ['a TEX address', 'tex1s2rt77ggv6q989lr49rkgzmh5slsksa9khdgte'],
  ])(
    'Tests that %s typed into To one character at a time downloads no registry and reaches no server, with pauses once its prefix is typed',
    async (_kind, address) => {
      render(sendUi(true));
      // Longer than the 700 ms the field waits before it looks a name up.
      const pauses = new Set([3, 4, 8, 20, address.length]);
      for (let i = 1; i <= address.length; i += 1) {
        await typeName(address.slice(0, i));
        if (pauses.has(i)) {
          await act(async () => {
            await new Promise(done => setTimeout(done, 900));
          });
        }
      }
      expect(listing).not.toHaveBeenCalled();
      expect(resolveOne).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    },
    20_000,
  );

  test('Tests that the review compares the pin with the address of the downloaded registry and the payment moves the pin there', async () => {
    mockReadPins.mockResolvedValue({ pepe: pinFingerprint(OLD) });
    const sendTransaction = jest
      .fn()
      .mockResolvedValue({ kind: 'sent', receipt: 'txid' });
    render(sendUi(true, sendTransaction));
    await pickPepe();
    await openReview();
    expect(reviewParams().sendPageState.toaddr.to).toBe(NOW);
    expect(reviewParams().znsPin).toEqual({ kind: 'changed', name: 'pepe' });
    expect(reviewParams().zcashMe.kind).toBe('verified');
    await act(async () => {
      deliver('send.confirm', '');
    });
    await waitFor(() => expect(mockPin).toHaveBeenCalledWith('pepe', NOW));
  });
});

describe('Check my name with the private ZNS lookup', () => {
  test('Tests that the own-name check reads the downloaded registry and sends the name to Zcash.me alone', async () => {
    const found = await checkOwnName('pepe.zec', {
      isMine: async address => address === NOW,
    });
    expect(found).toEqual({
      kind: 'checked',
      username: 'pepe',
      zns: { kind: 'here' },
      zcashMe: { kind: 'here', verified: true },
    });
    expect(resolveOne).not.toHaveBeenCalled();
    expect(requestsWithName()).toEqual(['https://zcash.me/api/lookup/pepe']);
  });

  test('Tests that the own-name check sends the name nowhere when the user turned the Zcash.me check off', async () => {
    const found = await checkOwnName('pepe.zec', {
      isMine: async address => address === NOW,
      zcashMe: false,
    });
    expect(found).toMatchObject({ zns: { kind: 'here' } });
    expect(listing).toHaveBeenCalledWith(500, 0);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(requestsWithName()).toEqual([]);
  });

  test('Tests that two checks of a name within 60 s download the registry once', async () => {
    const isMine = async (address: string) => address === NOW;
    await checkOwnName('pepe.zec', { isMine, zcashMe: false });
    await checkOwnName('pepe.zec', { isMine, zcashMe: false });
    expect(listing).toHaveBeenCalledTimes(1);
  });
});
