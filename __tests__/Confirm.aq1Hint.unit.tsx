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
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const translate = (key: string): TranslateType => key;

const vote = 'AQ1|baspana-almaty|VOTE|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HWA';

const pageWith = (memo: string, includeUAMemo = false) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = 'u1pay';
  page.toaddr.amount = '0.1';
  page.toaddr.memo = memo;
  page.toaddr.includeUAMemo = includeUAMemo;
  return page;
};

function makeProps(
  sendPageState: SendPageStateClass,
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
        sendPageState,
      },
    },
  };
}

const confirmUi = (sendPageState: SendPageStateClass) => {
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
  state.defaultUnifiedAddress = 'u1reply';
  return (
    <ContextAppLoadedProvider value={state}>
      <Confirm {...makeProps(sendPageState)} />
    </ContextAppLoadedProvider>
  );
};

describe('Confirm AQ1 memo hint', () => {
  test('Tests that the review shows the malformed hint when the memo starts with AQ1| and breaks the format', () => {
    const { getByTestId, getByText } = render(
      confirmUi(pageWith('AQ1|baspana-almaty|7KQ2M9XDZ|hi')),
    );
    expect(getByTestId('send.confirm.aq1-malformed')).toBeTruthy();
    expect(getByText('send.aq1-malformed')).toBeTruthy();
  });

  test('Tests that the review shows the reply-to hint when the reply-to address breaks a vote memo', () => {
    const { getByTestId } = render(confirmUi(pageWith(vote, true)));
    expect(getByTestId('send.confirm.aq1-reply-to')).toBeTruthy();
  });

  test('Tests that the review shows no hint when the memo is a well-formed AQ1 memo or a plain memo', () => {
    for (const memo of [vote, 'Thanks for the coffee']) {
      const { queryByTestId, unmount } = render(confirmUi(pageWith(memo)));
      expect(queryByTestId('send.confirm.aq1-malformed')).toBeNull();
      expect(queryByTestId('send.confirm.aq1-reply-to')).toBeNull();
      unmount();
    }
  });

  test('Tests that the send button stays enabled when the AQ1 hint shows', () => {
    const { getByTestId } = render(
      confirmUi(pageWith('AQ1|baspana-almaty|7KQ2M9XDZ|hi')),
    );
    expect(getByTestId('send.confirm.aq1-malformed')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });
});
