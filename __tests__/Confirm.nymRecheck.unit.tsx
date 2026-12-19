// The review offers one look at a clearnet name answer over Nym.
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
      footerComponent: (props: object) => unknown;
    }) => createElement(Fragment, {}, children, footerComponent({})),
  };
});

const mockAuthorize = jest.fn(async () => true);
jest.mock('@app/hooks/useAuthorize', () => ({
  useAuthorize: () => mockAuthorize,
}));

jest.mock('@app/services/ZnsPinImpl', () => ({
  forgetZnsPin: jest.fn(),
}));

const mockResolve = jest.fn();
jest.mock('@app/uris/resolveZnsName', () => ({
  ...jest.requireActual('@app/uris/resolveZnsName'),
  resolveZnsName: (...args: unknown[]) => mockResolve(...args),
}));

const mockAvailable = jest.fn(() => true);
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  ...jest.requireActual('@app/walletBackend/utils/mixnetHttp'),
  mixnetLookupsAvailable: () => mockAvailable(),
}));

import 'react-native';
import React from 'react';

import { act, fireEvent, render } from '@testing-library/react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Confirm from '@screens/Confirm';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, SendPageStateClass, ToAddrClass } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { AppDrawerParamList } from '@app/types';
import type { ZnsFreshCheck } from '@app/uris/znsAge';
import type { LookupRoute } from '@app/uris/lookupTransport';
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';
import { watchConsole } from '../__mocks__/consoleQuiet';

watchConsole(['pepe', 'pepa']);

const translate = (key: string): TranslateType => key;
const PAID = 'u1paid0000000000000000000000000000000000';

type Setup = { name?: LookupRoute; znsFresh?: ZnsFreshCheck };

const confirmUi = ({ name = 'clearnet', znsFresh }: Setup = {}) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = PAID;
  page.toaddr.amount = '0.1';
  page.toaddr.znsAlias = 'pepe.zcash';
  const props: NativeStackScreenProps<AppDrawerParamList, 'Confirm'> = {
    navigation: mockNavigation,
    route: {
      key: 'Key-1',
      name: Route.Confirm,
      params: {
        calculatedFee: 0.00001,
        proposalPools: { source: ['ironwood'], destination: ['ironwood'] },
        sendAllAmount: false,
        sendPageState: page,
        lookups: { name },
        znsFresh,
      },
    },
  };
  const inputs: SendPermitInputs = mockOnline;
  const state = { ...defaultAppContextLoaded };
  state.translate = translate;
  state.info = mockInfo;
  state.totalBalance = mockTotalBalance;
  state.zecPrice = mockZecPrice;
  state.biometrics = false;
  state.server = inputs.server;
  state.netInfo = inputs.netInfo;
  state.mixnetView = inputs.mixnetView;
  return {
    page,
    ui: (
      <ContextAppLoadedProvider value={state}>
        <Confirm {...props} />
      </ContextAppLoadedProvider>
    ),
  };
};

const pressCheck = async (view: ReturnType<typeof render>) => {
  await act(async () => {
    fireEvent.press(view.getByTestId('send.confirm.zns-nym-check'));
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAvailable.mockReturnValue(true);
});

describe('Confirm check of a name again over Nym', () => {
  test('Tests that the review offers the Nym check when the name came over clearnet and the phone can reach the mixnet', () => {
    const view = render(confirmUi().ui);
    expect(view.getByTestId('send.confirm.zns-nym-check')).toBeTruthy();
    expect(mockResolve).not.toHaveBeenCalled();
  });

  test('Tests that the review offers no Nym check when the name already came over Nym', () => {
    const view = render(confirmUi({ name: 'nym' }).ui);
    expect(view.queryByTestId('send.confirm.zns-nym-check')).toBeNull();
  });

  test('Tests that the review offers no Nym check when the phone cannot send a lookup over the mixnet', () => {
    mockAvailable.mockReturnValue(false);
    const view = render(confirmUi().ui);
    expect(view.queryByTestId('send.confirm.zns-nym-check')).toBeNull();
  });

  test('Tests that a press resolves the name afresh over Nym and says so when the address is the same', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: PAID, via: 'nym' });
    const view = render(confirmUi().ui);
    await pressCheck(view);
    expect(mockResolve).toHaveBeenCalledWith('pepe.zcash', expect.anything(), {
      fresh: true,
      route: 'nym',
    });
    expect(view.getByTestId('send.confirm.zns-nym-same')).toBeTruthy();
    expect(view.getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that another address over Nym keeps the recipient and holds the send button until the tick', async () => {
    mockResolve.mockResolvedValue({
      ok: true,
      address: 'u1other',
      via: 'nym',
    });
    const { page, ui } = confirmUi();
    const view = render(ui);
    await pressCheck(view);
    expect(view.getByTestId('send.confirm.zns-nym-differs')).toBeTruthy();
    expect(view.getByTestId('send.confirm.button')).toBeDisabled();
    expect(page.toaddr.to).toBe(PAID);
    fireEvent.press(view.getByTestId('send.confirm.zns-nym-ack'));
    expect(view.getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that a name nobody holds over Nym holds the send button until the tick when the open internet gave an address. Only the Nym answer differs.', async () => {
    mockResolve.mockResolvedValue({ ok: false, reason: 'not-found' });
    const { page, ui } = confirmUi();
    const view = render(ui);
    await pressCheck(view);
    expect(view.getByTestId('send.confirm.zns-nym-missing')).toBeTruthy();
    expect(view.queryByTestId('send.confirm.zns-nym-failed')).toBeNull();
    expect(view.getByTestId('send.confirm.button')).toBeDisabled();
    expect(page.toaddr.to).toBe(PAID);
    fireEvent.press(view.getByTestId('send.confirm.zns-nym-ack'));
    expect(view.getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that a mixnet failure says so and leaves the payment as it was', async () => {
    mockResolve.mockResolvedValue({ ok: false, reason: 'mixnet' });
    const view = render(confirmUi().ui);
    await pressCheck(view);
    expect(view.getByTestId('send.confirm.zns-nym-failed')).toBeTruthy();
    expect(view.getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that another address over Nym clears an earlier tick and shares the one tick box of the fresh look-alike note', async () => {
    mockResolve.mockResolvedValue({
      ok: true,
      address: 'u1other',
      via: 'nym',
    });
    const view = render(
      confirmUi({
        znsFresh: { kind: 'fresh-lookalike', name: 'pepe', known: 'pepa' },
      }).ui,
    );
    fireEvent.press(view.getByTestId('send.confirm.zns-fresh-ack'));
    expect(view.getByTestId('send.confirm.button')).toBeEnabled();
    await pressCheck(view);
    expect(view.queryByTestId('send.confirm.zns-nym-ack')).toBeNull();
    expect(view.getByTestId('send.confirm.button')).toBeDisabled();
  });

  test('Tests that the send button stays disabled and a press sends nothing while the Nym check runs', async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockResolve.mockReturnValue(
      new Promise(resolve => {
        answer = resolve;
      }),
    );
    const view = render(confirmUi().ui);
    await pressCheck(view);
    expect(view.getByTestId('send.confirm.button')).toBeDisabled();
    await act(async () => {
      fireEvent.press(view.getByTestId('send.confirm.button'));
    });
    expect(mockAuthorize).not.toHaveBeenCalled();
    expect(mockNavigation.replace).not.toHaveBeenCalled();
    await act(async () => {
      answer({ ok: true, address: 'u1other', via: 'nym' });
    });
    expect(view.getByTestId('send.confirm.zns-nym-differs')).toBeTruthy();
    expect(view.getByTestId('send.confirm.button')).toBeDisabled();
  });
});
