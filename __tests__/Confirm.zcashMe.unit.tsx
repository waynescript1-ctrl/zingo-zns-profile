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
import { Route } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { AppDrawerParamList } from '@app/types';
import type { ZcashMeCheck } from '@app/uris/zcashMeProfile';
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import mockSendPageState from '../__mocks__/dataMocks/mockSendPageState';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const translate = (key: string): TranslateType => key;

const online = mockOnline;

function makeProps(
  zcashMe?: ZcashMeCheck,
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
        sendPageState: mockSendPageState,
        zcashMe,
      },
    },
  };
}

const confirmUi = (inputs: SendPermitInputs, zcashMe?: ZcashMeCheck) => {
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
      <Confirm {...makeProps(zcashMe)} />
    </ContextAppLoadedProvider>
  );
};

const profile = {
  username: 'pepe',
  displayName: 'Pepe',
  address: 'u1pay',
  addressVerified: true,
  links: [{ platform: 'X', label: 'pepe', url: 'https://x.com/pepe' }],
};

describe('Confirm Zcash.me profile', () => {
  test('Tests that the review shows the verified profile and its links when the profile holds the payment address', () => {
    const { getByTestId, getByText } = render(
      confirmUi(online, { kind: 'verified', profile }),
    );
    expect(getByTestId('send.confirm.zcashme-verified')).toBeTruthy();
    expect(getByText(/X: pepe/)).toBeTruthy();
  });

  test('Tests that a profile link shows as platform and label text with no URL and no link role when the review shows the note', () => {
    const { getByTestId, queryByText, UNSAFE_root } = render(
      confirmUi(online, { kind: 'verified', profile }),
    );
    expect(getByTestId('send.confirm.zcashme-verified')).toHaveTextContent(
      /X: pepe/,
    );
    expect(queryByText(/x\.com/)).toBeNull();
    expect(
      UNSAFE_root.findAll(node => node.props.accessibilityRole === 'link'),
    ).toEqual([]);
  });

  test('Tests that the review warns when the profile holds another address', () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi(online, { kind: 'other-address', profile }),
    );
    expect(getByTestId('send.confirm.zcashme-other-address')).toBeTruthy();
    expect(queryByTestId('send.confirm.zcashme-verified')).toBeNull();
  });

  test('Tests that the review says Zcash.me went unchecked when it did not answer', () => {
    const { getByTestId } = render(
      confirmUi(online, { kind: 'unchecked', name: 'pepe' }),
    );
    expect(getByTestId('send.confirm.zcashme-unchecked')).toBeTruthy();
  });

  test('Tests that the review shows nothing from Zcash.me when there is no profile', () => {
    const { queryByTestId } = render(confirmUi(online));
    for (const kind of [
      'verified',
      'unverified',
      'other-address',
      'unchecked',
    ]) {
      expect(queryByTestId(`send.confirm.zcashme-${kind}`)).toBeNull();
    }
  });
});
