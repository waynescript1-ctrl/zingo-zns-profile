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

import { render } from '@testing-library/react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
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
import { AppDrawerParamList } from '@app/types';
import en from '@app/translations/en.json';
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const send: Record<string, unknown> = en.send;
const translate = (key: string): TranslateType => {
  const text = send[key.replace(/^send\./, '')];
  return typeof text === 'string' ? text : key;
};

const MAINNET_ADDRESS =
  'u1l9f0l4348negsncgr9pxd9d3qgm4yca9pj3ecx0zvh4hkje8vd0zjq2y8xj4nq3';

/** Maria, saved from the name maria.zcash on `chain`. */
const maria = (chain: ChainNameEnum, address: string) =>
  new AddressBookFileClass(
    'Maria',
    address,
    '#e35f36',
    false,
    chain,
    'ZEC',
    'maria.zcash',
  );

const confirmUi = (addressBook: AddressBookFileClass[]) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = MAINNET_ADDRESS;
  page.toaddr.amount = '0.1';
  page.toaddr.znsAlias = 'maria.zec';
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
        lookups: { name: 'clearnet' },
        checkedAt: { name: Date.now() },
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
  state.addressBook = addressBook;
  return (
    <ContextAppLoadedProvider value={state}>
      <Confirm {...props} />
    </ContextAppLoadedProvider>
  );
};

describe('Confirm recipient of a name saved on another network', () => {
  test('Tests that a mainnet review of maria.zec shows no contact name when Maria was saved from maria.zcash on testnet. The source reads Typed in To.', () => {
    const view = render(
      confirmUi([maria(ChainNameEnum.testChainName, 'utest1mariaold')]),
    );
    expect(view.queryAllByText(/Maria/)).toHaveLength(0);
    expect(view.getByTestId('send.confirm.checked.source')).toHaveTextContent(
      'Typed in To',
      { exact: false },
    );
  });

  test('Tests that a mainnet review of maria.zec shows the contact name when Maria was saved from maria.zcash on mainnet', () => {
    const view = render(
      confirmUi([maria(ChainNameEnum.mainChainName, MAINNET_ADDRESS)]),
    );
    expect(view.getAllByText(/Maria/).length).toBeGreaterThan(0);
    expect(view.getByTestId('send.confirm.checked.source')).toHaveTextContent(
      'Saved contact',
      { exact: false },
    );
  });
});
