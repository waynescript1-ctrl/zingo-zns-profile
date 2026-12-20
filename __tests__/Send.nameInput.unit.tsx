// The address tests type into To one character at a time; under a full parallel
// run on a slow machine one test can pass 5 s.
jest.setTimeout(20000);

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

const mockReadPins = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: () => mockReadPins(),
  pinZnsAddress: jest.fn(),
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
import { ZNS } from 'zcashname-sdk';
import {
  setLookupTransports,
  setNymOnly,
  setPrivateLookups,
} from '@app/uris/lookupRoute';
import type { resolveZnsName as resolveZnsNameType } from '@app/uris/resolveZnsName';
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
import { watchConsole } from '../__mocks__/consoleQuiet';

watchConsole(['pepe', 'mila', 'a1ice', 'tmax.zec']);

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
  book?: AddressBookFileClass[];
  words?: Record<string, string>;
  zcashMeCheck?: boolean;
  chain?: ChainNameEnum;
  privateLookups?: boolean;
};

const sendUi = ({
  to = '',
  book = [pepe],
  words = {},
  zcashMeCheck = true,
  chain = ChainNameEnum.mainChainName,
  privateLookups = false,
}: Setup) => {
  const sendPageState = new SendPageStateClass(new ToAddrClass(0));
  sendPageState.toaddr.to = to;
  const state = { ...defaultAppContextLoaded };
  state.valueTransfers = mockValueTransfers;
  state.addresses = mockAddresses;
  state.translate = (key: string): TranslateType => words[key] ?? key;
  state.info = mockInfo;
  state.totalBalance = mockTotalBalance;
  state.sendPageState = sendPageState;
  state.server = remoteServer(mockInfo.serverUri, chain);
  state.netInfo = mockOnline.netInfo;
  state.mixnetView = mockOnline.mixnetView;
  state.sendPermitNow = () => sendPermit(mockOnline);
  state.addressBook = book;
  state.zcashMeCheck = zcashMeCheck;
  state.privateLookups = privateLookups;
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

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockLookup.mockResolvedValue({ kind: 'not-found' });
  mockReadPins.mockResolvedValue({});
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

describe('Send recipient name input', () => {
  test.each([
    ['Pepe.ZEC', 'pepe.zec'],
    ['\u200bpepe.zec\u00a0', 'pepe.zec'],
    ['pepe\uff0ezec', 'pepe.zec'],
    ['pepe.zec.', 'pepe.zec'],
    ['tmax.zec', 'tmax.zec'],
  ])(
    'Tests that %j is looked up as %j when it is typed in To',
    async (typed, alias) => {
      render(sendUi({}));
      await settle();
      await typeName(typed);
      expect(mockResolve).toHaveBeenCalledWith(
        alias,
        ChainNameEnum.mainChainName,
      );
      expect(screen.getByTestId('send.result.name')).toBeTruthy();
    },
  );

  test.each([['p\u0435pe.zec'], ['\u212Aelvin.zec']])(
    'Tests that %j shows the other-alphabet row and asks no registry when it holds a look-alike letter',
    async typed => {
      render(sendUi({}));
      await settle();
      await typeName(typed);
      advance(1000);
      await settle();
      expect(mockResolve).not.toHaveBeenCalled();
      expect(mockLookup).not.toHaveBeenCalled();
      expect(
        screen.getByTestId('send.result.name-lookalike'),
      ).toHaveTextContent(/send\.name-lookalike/);
      expect(Utils.isValidAddress).not.toHaveBeenCalledWith(
        typed,
        expect.anything(),
      );
    },
  );

  test.each([['zech\u200bariah.zec'], ['z\u0435chariah'], ['\uff41lice.zec']])(
    'Tests that %j is blocked in To with the character named, and no registry or fetch is asked',
    async typed => {
      const realFetch = global.fetch;
      const fetchSpy = jest.fn();
      global.fetch = fetchSpy;
      try {
        render(sendUi({}));
        await settle();
        await typeName(typed);
        advance(1000);
        await settle();
        const row = screen.getByTestId('send.result.name-lookalike');
        expect(row).toHaveTextContent(/send\.lookalike-(hidden|homoglyph|fullwidth)/);
        expect(row).toHaveTextContent(/send\.lookalike-blocked/);
        expect(mockResolve).not.toHaveBeenCalled();
        expect(mockLookup).not.toHaveBeenCalled();
        expect(fetchSpy).not.toHaveBeenCalled();
      } finally {
        global.fetch = realFetch;
      }
    },
  );

  test('Tests that the indexer gets one request, for the last name, when the user types faster than one letter per 700 ms. No request leaves before the field rests for 700 ms.', async () => {
    render(sendUi({}));
    await settle();
    for (const typed of ['m', 'mi', 'mil', 'mila']) {
      fireEvent.changeText(
        screen.getByTestId('send.addressplaceholder'),
        typed,
      );
      advance(300);
    }
    advance(399);
    await settle();
    expect(mockResolve).not.toHaveBeenCalled();
    advance(1);
    await settle();
    expect(mockResolve).toHaveBeenCalledTimes(1);
    expect(mockResolve).toHaveBeenCalledWith(
      'mila.zec',
      ChainNameEnum.mainChainName,
    );
  });

  test('Tests that a bare name copying a saved name with a Cyrillic letter shows the other-alphabet row when it is typed in To. The saved entry is not offered and no registry is asked.', async () => {
    render(sendUi({}));
    await settle();
    fireEvent.changeText(screen.getByTestId('send.addressplaceholder'), 'Pe');
    await settle();
    expect(screen.getByTestId('send.result.contact.Pepe')).toBeTruthy();
    await typeName('P\u0435pe');
    advance(1000);
    await settle();
    expect(screen.getByTestId('send.result.name-lookalike')).toBeTruthy();
    expect(screen.queryByTestId('send.result.contact.Pepe')).toBeNull();
    expect(mockResolve).not.toHaveBeenCalled();
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test.each([
    ['rnaria', 'maria', 'contact'],
    ['a1ice.zec', 'alice', 'pin'],
    ['paypa1', 'paypal', 'pin'],
  ])(
    'Tests that %j shows the look-alike row for %j and asks no registry when it reads like a known name',
    async (typed, known, source) => {
      global.fetch = jest.fn();
      if (source === 'pin') {
        mockReadPins.mockResolvedValue({
          alice: '0'.repeat(32),
          paypal: '1'.repeat(32),
        });
      }
      const words = {
        'send.name-confusable-title': 'Looks like {known}',
        'send.name-confusable': '{name} differs from {known}. {known} again.',
      };
      render(
        sendUi(
          source === 'contact'
            ? {
                words,
                book: [
                  new AddressBookFileClass(
                    'Maria',
                    'u1maria',
                    '#3b82f6',
                    false,
                    ChainNameEnum.mainChainName,
                    'ZEC',
                  ),
                ],
              }
            : { words },
        ),
      );
      await settle();
      await typeName(typed);
      advance(1000);
      await settle();
      const bare = typed.toLowerCase().replace(/\.zec$/, '');
      expect(screen.getByText(`Looks like ${known}`)).toBeTruthy();
      expect(
        screen.getByText(`${bare} differs from ${known}. ${known} again.`),
      ).toBeTruthy();
      expect(mockResolve).not.toHaveBeenCalled();
      expect(mockLookup).not.toHaveBeenCalled();
      expect(global.fetch).not.toHaveBeenCalled();
    },
  );

  test.each([['pepe'], ['bob'], ['a1ice']])(
    'Tests that %j is looked up when no known name reads like it. A saved name and a name with no known twin pass.',
    async typed => {
      render(sendUi({}));
      await settle();
      await typeName(typed);
      expect(screen.queryByTestId('send.result.name-confusable')).toBeNull();
      expect(mockResolve).toHaveBeenCalledWith(
        `${typed}.zec`,
        ChainNameEnum.mainChainName,
      );
    },
  );

  test('Tests that a zcash: URI whose address is a name asks no registry when it is pasted in To', async () => {
    jest.spyOn(Utils, 'isValidAddress').mockImplementation(async address => ({
      isValid: address.startsWith('u1'),
      shieldedOnlyUA: '',
      reach: 'payable',
    }));
    render(sendUi({}));
    await settle();
    await typeName('zcash:pepe.zec?amount=1');
    advance(1000);
    await settle();
    expect(mockResolve).not.toHaveBeenCalled();
  });

  test.each([
    ['a unified address', 'u1qv3nfl2t6ymzez9jwpxd6v8wk2c3r6h0yuh9g4d5xws2'],
    ['a transparent address', 't1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU'],
    ['a Sapling address', 'zs1q8hzmyr9u2l0f5t8lfz4c6jwz0ac6xsj4mpnkxq0d7k'],
    ['a TEX address', 'tex1s2rt77ggv6q989lr49rkgzmh5slsksa9khdgte'],
    [
      'a TEX address in capitals, as a QR code gives it',
      'TEX1S2RT77GGV6Q989LR49RKGZMH5SLSKSA9KHDGTE',
    ],
  ])(
    'Tests that no part of %s reaches ZNS or Zcash.me when it is typed in To one character at a time',
    async (_kind, address) => {
      mockResolve.mockResolvedValue({ ok: false, reason: 'not-found' });
      jest.spyOn(Utils, 'isValidAddress').mockImplementation(async typed => ({
        isValid: typed === address,
        shieldedOnlyUA: '',
        reach: 'payable',
      }));
      render(sendUi({}));
      await settle();
      for (let i = 1; i <= address.length; i += 1) {
        await typeName(address.slice(0, i));
      }
      const asked = mockResolve.mock.calls.map(call =>
        String(call[0]).replace(/\.zec$/, ''),
      );
      // Only a fragment shorter than the address kind (`u`, `t`, `z`, `te`)
      // can read as a name before the prefix is complete.
      expect(
        asked.filter(name => !['u', 't', 'z', 'te'].includes(name)),
      ).toEqual([]);
      expect(mockLookup).not.toHaveBeenCalled();
    },
  );
});

describe('Private lookups when the mixnet fails at once', () => {
  const realResolve = jest.requireActual('@app/uris/resolveZnsName')
    .resolveZnsName as typeof resolveZnsNameType;

  afterEach(() => {
    setPrivateLookups(false);
    setLookupTransports();
  });

  test.each([
    ['the native module is missing', undefined],
    [
      'the first mixnet request fails',
      {
        nym: {
          route: 'nym' as const,
          send: async () => ({
            kind: 'failed' as const,
            route: 'nym' as const,
            reason: 'mixnet' as const,
          }),
        },
      },
    ],
  ])(
    'Tests that a typed name shows the mixnet row and nothing goes out in the open when %s. No review button shows.',
    async (_case, transports) => {
      const fetchSpy = jest.fn();
      const realFetch = global.fetch;
      global.fetch = fetchSpy;
      const sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
      setLookupTransports(transports);
      setPrivateLookups(true);
      mockResolve.mockImplementation(realResolve);
      try {
        render(sendUi({ privateLookups: true }));
        await settle();
        await typeName('maria.zec');
        advance(31_000);
        await settle();
        expect(screen.getByTestId('send.result.name-mixnet')).toHaveTextContent(
          'send.name-mixnet',
          { exact: false },
        );
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(sdkName).not.toHaveBeenCalled();
        expect(screen.queryByTestId('send.button')).toBeNull();
      } finally {
        global.fetch = realFetch;
      }
    },
  );
});

describe('Nym only', () => {
  const realResolve = jest.requireActual('@app/uris/resolveZnsName')
    .resolveZnsName as typeof resolveZnsNameType;

  afterEach(() => {
    setNymOnly(false);
    setPrivateLookups(false);
    setLookupTransports();
  });

  test('Tests that with Nym only on and Private lookups off a typed name shows the Nym only row, nothing goes out in the open and no review button shows', async () => {
    const fetchSpy = jest.fn();
    const realFetch = global.fetch;
    global.fetch = fetchSpy;
    const sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
    setNymOnly(true);
    mockResolve.mockImplementation(realResolve);
    try {
      render(sendUi({}));
      await settle();
      await typeName('maria.zec');
      advance(1_000);
      await settle();
      expect(screen.getByTestId('send.result.name-nym-only')).toHaveTextContent(
        'send.name-nym-only',
        { exact: false },
      );
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(sdkName).not.toHaveBeenCalled();
      expect(screen.queryByTestId('send.button')).toBeNull();
    } finally {
      global.fetch = realFetch;
    }
  });
});
