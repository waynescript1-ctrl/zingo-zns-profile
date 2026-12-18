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

jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: async () => ({}),
  pinZnsAddress: async () => ({}),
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

/**
 * Send runs the real Zcash.me lookup against a fetch stub and opens the
 * review. The review then renders with the route Send navigated to.
 */

import 'react-native';
import React from 'react';

import {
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
import {
  AddressBookFileClass,
  ChainNameEnum,
  Route,
  SendPageStateClass,
  ToAddrClass,
} from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { clearZcashMeCache } from '@app/uris/zcashMeProfile';
import Utils from '@app/utils';
import RPCModule from '@app/RPCModule';
import { sendPermit } from '@app/walletBackend/transforms/sendPermit';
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

const navigate = mockNavigation.navigate as jest.Mock;
const fetchMock = jest.fn();

const appState = (zcashMeCheck: boolean) => {
  const sendPageState = new SendPageStateClass(new ToAddrClass(0));
  sendPageState.toaddr.to = PEPE;
  sendPageState.toaddr.amount = '0.1';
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
    addressBook: [pepe],
    biometrics: false,
    zcashMeCheck,
  };
};

/** Presses Send on the form and renders the review it opens. */
const review = async (zcashMeCheck = true, prefetched = false) => {
  const state = appState(zcashMeCheck);
  const send = render(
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
  const button = await waitFor(() => send.getByTestId('send.button'), {
    timeout: 5000,
  });
  if (prefetched) {
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  }
  fireEvent.press(button);
  const params = await waitFor(() => {
    const call = navigate.mock.calls.find(([route]) => route === Route.Confirm);
    expect(call).toBeDefined();
    return call[1];
  });
  send.unmount();
  return render(
    <ContextAppLoadedProvider value={state}>
      <Confirm
        navigation={mockNavigation}
        route={{ key: 'Key-2', name: Route.Confirm, params }}
      />
    </ContextAppLoadedProvider>,
  );
};

const answer = (status: number, body: object) => ({
  status,
  headers: {
    get: (name: string) =>
      name === 'content-type' ? 'application/json' : null,
  },
  text: async () => JSON.stringify(body),
});

const profile = (address: string, verified: boolean) =>
  answer(200, {
    address,
    address_verified: verified,
    display_name: 'Pepe',
    links: [{ platform: 'X', label: 'pepe', url: 'https://x.com/pepe' }],
  });

const NOTES = ['verified', 'unverified', 'other-address', 'unchecked'];

/** The Zcash.me notes the review shows. */
const notes = (view: ReturnType<typeof render>) =>
  NOTES.filter(kind => view.queryByTestId(`send.confirm.zcashme-${kind}`));

beforeEach(() => {
  jest.clearAllMocks();
  clearZcashMeCache();
  global.fetch = fetchMock;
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

describe('Send to review with Zcash.me', () => {
  test('Tests that the review shows the verified note with the profile links when Zcash.me verified the payment address', async () => {
    fetchMock.mockResolvedValue(profile(PEPE, true));
    const view = await review();
    expect(notes(view)).toEqual(['verified']);
    expect(view.getByText(/X: pepe/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://zcash.me/api/lookup/pepe',
      expect.anything(),
    );
  });

  test('Tests that the review shows the unverified note when the profile lists the payment address without verification', async () => {
    fetchMock.mockResolvedValue(profile(PEPE, false));
    const view = await review();
    expect(notes(view)).toEqual(['unverified']);
  });

  test('Tests that the review warns when the profile holds another address. The payment keeps the ZNS address', async () => {
    fetchMock.mockResolvedValue(profile('u1elsewhere', true));
    const view = await review();
    expect(notes(view)).toEqual(['other-address']);
    const [, params] = navigate.mock.calls.find(
      ([route]) => route === Route.Confirm,
    );
    expect(params.sendPageState.toaddr.to).toBe(PEPE);
  });

  test('Tests that the review says Zcash.me went unchecked when the request fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    const view = await review();
    expect(notes(view)).toEqual(['unchecked']);
  });

  test('Tests that the review shows no Zcash.me note when the name has no profile', async () => {
    fetchMock.mockResolvedValue(answer(404, {}));
    const view = await review();
    expect(notes(view)).toEqual([]);
  });

  test('Tests that Zcash.me gets no request and the review shows no note when the user turned the check off', async () => {
    fetchMock.mockResolvedValue(profile(PEPE, true));
    const view = await review(false);
    expect(notes(view)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that the review reuses the answer of the prefetch when the lookup started before the press', async () => {
    fetchMock.mockResolvedValue(profile(PEPE, true));
    const view = await review(true, true);
    expect(notes(view)).toEqual(['verified']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
