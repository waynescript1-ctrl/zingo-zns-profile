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
import type { ReviewLookups } from '@app/uris/paymentLeaks';
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const translate = (key: string): TranslateType => key;

const UA = 'u1pay00000000000000000000000000000000000000';
const T = 't1abcdefghijklmnopqrstuvwxyz1234567';

type Review = {
  to?: string;
  memo?: string;
  lookups?: ReviewLookups;
  memoDropped?: boolean;
};

const confirmUi = ({ to = UA, memo = '', lookups, memoDropped }: Review) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = to;
  page.toaddr.amount = '0.1';
  page.toaddr.memo = memo;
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
        lookups,
        memoDropped,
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
  return (
    <ContextAppLoadedProvider value={state}>
      <Confirm {...props} />
    </ContextAppLoadedProvider>
  );
};

const LINES = [
  'transparent',
  'memo-dropped',
  'name-clearnet',
  'profile-clearnet',
] as const;

/** The leak lines the review shows. */
const shown = (view: ReturnType<typeof render>) =>
  LINES.filter(line => view.queryByTestId(`send.confirm.leak-${line}`));

describe('Confirm leak note', () => {
  test('Tests that the review shows no leak note when the payment goes to a shielded address and every lookup went over Nym', () => {
    for (const review of [
      {},
      { lookups: { name: 'nym', profile: 'nym' } },
    ] as Review[]) {
      const view = render(confirmUi(review));
      expect(view.queryByTestId('send.confirm.leaks')).toBeNull();
      view.unmount();
    }
  });

  test('Tests that the review lists the transparent line alone when the recipient is transparent and no memo was written', () => {
    const view = render(confirmUi({ to: T }));
    expect(shown(view)).toEqual(['transparent']);
    expect(view.getByText('send.leak-transparent')).toBeTruthy();
  });

  test('Tests that the review lists the dropped memo when Send left a memo out for a transparent recipient', () => {
    const view = render(confirmUi({ to: T, memoDropped: true }));
    expect(shown(view)).toEqual(['transparent', 'memo-dropped']);
  });

  test('Tests that the review lists the name line when the name lookup went over clearnet', () => {
    const view = render(confirmUi({ lookups: { name: 'clearnet' } }));
    expect(shown(view)).toEqual(['name-clearnet']);
  });

  test('Tests that the review lists the profile line when the Zcash.me profile came over clearnet', () => {
    const view = render(
      confirmUi({ lookups: { name: 'nym', profile: 'clearnet' } }),
    );
    expect(shown(view)).toEqual(['profile-clearnet']);
  });

  test('Tests that a screen reader reads the note title and every line in one label when all four lines apply', () => {
    const view = render(
      confirmUi({
        to: T,
        memoDropped: true,
        lookups: { name: 'clearnet', profile: 'clearnet' },
      }),
    );
    expect(shown(view)).toEqual([...LINES]);
    expect(
      view.getByTestId('send.confirm.leaks').props.accessibilityLabel,
    ).toBe(
      [
        'send.leaks-title',
        'send.leak-transparent',
        'send.leak-memo-dropped',
        'send.leak-name-clearnet',
        'send.leak-profile-clearnet',
      ].join('. '),
    );
  });

  test('Tests that the send button keeps its state when the leak note shows', () => {
    const view = render(
      confirmUi({ to: T, lookups: { name: 'clearnet', profile: 'clearnet' } }),
    );
    expect(view.getByTestId('send.confirm.button')).toBeEnabled();
  });
});
