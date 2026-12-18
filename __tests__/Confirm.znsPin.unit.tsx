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

import 'react-native';
import React from 'react';

import { render } from '@testing-library/react-native';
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
import type { ZnsCheck } from '@app/uris/recheckZnsContact';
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
  znsPin?: ZnsPinCheck,
  znsCheck?: ZnsCheck,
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
        znsPin,
        znsCheck,
      },
    },
  };
}

const confirmUi = (znsPin?: ZnsPinCheck, znsCheck?: ZnsCheck) => {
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
  return (
    <ContextAppLoadedProvider value={state}>
      <Confirm {...makeProps(znsPin, znsCheck)} />
    </ContextAppLoadedProvider>
  );
};

describe('Confirm ZNS pin', () => {
  test('Tests that the review warns when the name pointed to another address at the last payment', () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    expect(getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
  });

  test('Tests that the send button stays enabled when the pin warning shows', () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    expect(getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that the review shows no pin warning for a first payment or a payment to the pinned address', () => {
    for (const pin of [undefined, { kind: 'unpinned' }, { kind: 'same' }] as (
      ZnsPinCheck | undefined
    )[]) {
      const { queryByTestId, unmount } = render(confirmUi(pin));
      expect(queryByTestId('send.confirm.zns-pin-changed')).toBeNull();
      unmount();
    }
  });

  test('Tests that only the contact warning shows when the saved contact also points to another address', () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi(
        { kind: 'changed', name: 'pepe' },
        {
          kind: 'changed',
          alias: 'pepe.zcash',
          previous: 'u1pay',
          address: 'u1new',
        },
      ),
    );
    expect(getByTestId('send.confirm.zns-changed')).toBeTruthy();
    expect(queryByTestId('send.confirm.zns-pin-changed')).toBeNull();
  });
});
