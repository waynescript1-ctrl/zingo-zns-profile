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
import en from '@app/translations/en.json';
import { addressWords } from '@app/uris/addressWords';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const translate = (key: string): TranslateType =>
  key === 'addresswords.label' ? en.addresswords.label : key;

const UA = 'u1l9f0l4348negsncgr9pxd9d3qgm4yca9pj3ecx0zvh4hkje8vd0zjq2y8xj4nq3';

const pageTo = (address: string) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = address;
  page.toaddr.amount = '0.1';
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

describe('Confirm address words', () => {
  test('Tests that the review shows the four words of the recipient address under the recipient when it opens.', () => {
    const { getByTestId, queryByTestId } = render(confirmUi(pageTo(UA)));
    expect(getByTestId('send.confirm.words.words').props.children).toBe(
      'Check by voice: thunder · chess · ocean · galaxy',
    );
    expect(queryByTestId('send.confirm.words.note')).toBeNull();
  });

  test('Tests that the review shows the words of a transparent recipient when the payment goes to one.', () => {
    const t = 't1duiEGg7b39nfQee3XaTY4f5McqfyJKhBi';
    const { getByTestId } = render(confirmUi(pageTo(t)));
    expect(getByTestId('send.confirm.words.words').props.children).toBe(
      `Check by voice: ${addressWords(t, 'en').join(' · ')}`,
    );
  });

  test('Tests that the send button keeps its state when the words show.', () => {
    const { getByTestId } = render(confirmUi(pageTo(UA)));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });
});
