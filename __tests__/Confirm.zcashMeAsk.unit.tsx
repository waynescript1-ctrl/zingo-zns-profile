// The review offers a one-time Zcash.me check when the setting is off.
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
      footerComponent: (props: object) => unknown;
    }) => createElement(Fragment, {}, children, footerComponent({})),
  };
});

const mockAuthorize = jest.fn(async () => true);
jest.mock('@app/hooks/useAuthorize', () => ({
  useAuthorize: () => mockAuthorize,
}));

const mockLookup = jest.fn();
jest.mock('@app/uris/zcashMeProfile', () => ({
  ...jest.requireActual('@app/uris/zcashMeProfile'),
  lookupZcashMe: (...args: unknown[]) => mockLookup(...args),
}));

jest.mock('@app/services/ZnsPinImpl', () => ({
  forgetZnsPin: jest.fn(),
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
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const translate = (key: string): TranslateType => key;

const page = new SendPageStateClass(new ToAddrClass(0));
page.toaddr.to = 'u1new';
page.toaddr.amount = '0.1';
page.toaddr.znsAlias = 'pepe.zcash';

function makeProps(
  zcashMeAsk?: string,
): NativeStackScreenProps<AppDrawerParamList, 'Confirm'> {
  return {
    navigation: mockNavigation,
    route: {
      key: 'Key-1',
      name: Route.Confirm,
      params: {
        calculatedFee: 0.00001,
        proposalPools: { source: ['ironwood'], destination: ['ironwood'] },
        sendAllAmount: false,
        sendPageState: page,
        zcashMeAsk,
        lookups: { name: 'nym' },
      },
    },
  };
}

const addLastSnackbar = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
});

const confirmUi = (zcashMeAsk?: string) => {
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
  state.addLastSnackbar = addLastSnackbar;
  return (
    <ContextAppLoadedProvider value={state}>
      <Confirm {...makeProps(zcashMeAsk)} />
    </ContextAppLoadedProvider>
  );
};

const profile = (address: string) => ({
  kind: 'profile' as const,
  profile: { username: 'pepe', address, addressVerified: true, links: [] },
});

describe('Confirm one-time Zcash.me check', () => {
  test('Tests that the review sends nothing to zcash.me until the user presses the check', () => {
    const { getByTestId } = render(confirmUi('pepe'));
    expect(getByTestId('send.confirm.zcashme-ask')).toBeTruthy();
    expect(mockLookup).not.toHaveBeenCalled();
  });

  test('Tests that a press asks zcash.me for the name and shows the profile with its clearnet note when the profile holds the payment address', async () => {
    mockLookup.mockResolvedValue(profile('u1new'));
    const { getByTestId, queryByTestId } = render(confirmUi('pepe'));
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.zcashme-ask'));
    });
    expect(mockLookup).toHaveBeenCalledWith('pepe', {
      signal: expect.any(AbortSignal),
    });
    expect(getByTestId('send.confirm.zcashme-verified')).toBeTruthy();
    expect(getByTestId('send.confirm.leak-profile-clearnet')).toBeTruthy();
    expect(queryByTestId('send.confirm.zcashme-ask')).toBeNull();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that a press that finds another address in the profile holds the send button until the tick', async () => {
    mockLookup.mockResolvedValue(profile('u1elsewhere'));
    const { getByTestId } = render(confirmUi('pepe'));
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.zcashme-ask'));
    });
    expect(getByTestId('send.confirm.zcashme-other-address')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(getByTestId('send.confirm.zcashme-ack'));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that the review says there is no profile when zcash.me has none', async () => {
    mockLookup.mockResolvedValue({ kind: 'not-found' });
    const { getByTestId } = render(confirmUi('pepe'));
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.zcashme-ask'));
    });
    expect(getByTestId('send.confirm.zcashme-none')).toBeTruthy();
  });

  test('Tests that the review offers no check when Send passed no name to ask', () => {
    const { queryByTestId } = render(confirmUi());
    expect(queryByTestId('send.confirm.zcashme-ask')).toBeNull();
  });

  test('Tests that the request stops when the review closes before zcash.me answers', () => {
    mockLookup.mockReturnValue(new Promise(() => {}));
    const { getByTestId, unmount } = render(confirmUi('pepe'));
    fireEvent.press(getByTestId('send.confirm.zcashme-ask'));
    unmount();
    expect(mockLookup.mock.calls[0][1].signal.aborted).toBe(true);
  });

  test('Tests that an aborted ask shows no result when the lookup reports it was stopped. The check stays on the review.', async () => {
    mockLookup.mockResolvedValue({ kind: 'aborted' });
    const { getByTestId, queryByTestId } = render(confirmUi('pepe'));
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.zcashme-ask'));
    });
    expect(getByTestId('send.confirm.zcashme-ask')).toBeTruthy();
    expect(queryByTestId('send.confirm.zcashme-none')).toBeNull();
    expect(queryByTestId('send.confirm.zcashme-verified')).toBeNull();
  });
});
