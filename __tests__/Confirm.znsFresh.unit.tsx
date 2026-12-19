// The review cautions about a ZNS name registered in the last day.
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

jest.mock('@app/services/ZnsPinImpl', () => ({
  forgetZnsPin: jest.fn(),
}));

import 'react-native';
import React from 'react';

import { fireEvent, render } from '@testing-library/react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Confirm from '@screens/Confirm';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, SendPageStateClass, ToAddrClass } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { AppDrawerParamList } from '@app/types';
import type { ZnsPinCheck } from '@app/uris/znsPin';
import type { ZnsFreshCheck } from '@app/uris/znsAge';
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
  znsFresh?: ZnsFreshCheck,
  znsPin?: ZnsPinCheck,
  znsUnread?: string,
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
        znsFresh,
        znsPin,
        znsUnread,
      },
    },
  };
}

const addLastSnackbar = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
});

const confirmUi = (
  znsFresh?: ZnsFreshCheck,
  znsPin?: ZnsPinCheck,
  znsUnread?: string,
) => {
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
      <Confirm {...makeProps(znsFresh, znsPin, znsUnread)} />
    </ContextAppLoadedProvider>
  );
};

describe('Confirm fresh ZNS name', () => {
  test('Tests that the review shows the caution and keeps the send button enabled when the name was registered in the last day', () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi({ kind: 'fresh', name: 'pepe' }),
    );
    expect(getByTestId('send.confirm.zns-fresh')).toBeTruthy();
    expect(queryByTestId('send.confirm.zns-fresh-ack')).toBeNull();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that the send button waits for the tick when the fresh name also reads like a known name', () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'fresh-lookalike', name: 'pepe', known: 'pepa' }),
    );
    expect(getByTestId('send.confirm.zns-fresh-lookalike')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(getByTestId('send.confirm.zns-fresh-ack'));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that one tick box serves both notes when a fresh look-alike name was also registered again since the last payment', () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi(
        { kind: 'fresh-lookalike', name: 'pepe', known: 'pepa' },
        { kind: 'reregistered', name: 'pepe', moved: false },
      ),
    );
    expect(queryByTestId('send.confirm.zns-fresh-ack')).toBeNull();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(getByTestId('send.confirm.zns-pin-ack'));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that the review shows the age-unknown line with no tick box and keeps the send button enabled when the chain tip was unknown', () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi({ kind: 'age-unknown', name: 'pepe' }),
    );
    expect(getByTestId('send.confirm.zns-age-unknown')).toBeTruthy();
    expect(queryByTestId('send.confirm.zns-fresh')).toBeNull();
    expect(queryByTestId('send.confirm.zns-fresh-ack')).toBeNull();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that the review shows no caution when the name has no fresh registration', () => {
    const { getByTestId, queryByTestId } = render(confirmUi());
    expect(queryByTestId('send.confirm.zns-fresh')).toBeNull();
    expect(queryByTestId('send.confirm.zns-fresh-lookalike')).toBeNull();
    expect(queryByTestId('send.confirm.zns-age-unknown')).toBeNull();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });
});

describe('Confirm unread ZNS registration', () => {
  test('Tests that the review says the registration could not be checked and keeps the send button enabled when no pin holds a registration', () => {
    const { getByTestId } = render(confirmUi(undefined, undefined, 'pepe'));
    expect(getByTestId('send.confirm.zns-unread')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });
});
