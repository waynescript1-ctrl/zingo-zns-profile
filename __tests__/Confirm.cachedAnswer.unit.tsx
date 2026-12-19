// The review notes a name with a transparent address and the age of cached answers.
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
import type { ZcashMeCheck } from '@app/uris/zcashMeProfile';
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const translate = (key: string): TranslateType => key;

type Setup = {
  to?: string;
  alias?: string;
  checkedAt?: { name?: number; profile?: number };
  zcashMe?: ZcashMeCheck;
};

const confirmUi = ({
  to = 'u1new',
  alias = 'pepe.zcash',
  checkedAt,
  zcashMe,
}: Setup) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = to;
  page.toaddr.amount = '0.1';
  page.toaddr.znsAlias = alias;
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
        checkedAt,
        zcashMe,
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

const profile = {
  username: 'pepe',
  address: 'u1new',
  addressVerified: true,
  links: [],
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Confirm note on a name with a transparent address', () => {
  test('Tests that the review says payments to the name are public and keeps the send button enabled when the name points at a transparent address', () => {
    const { getByTestId } = render(
      confirmUi({ to: 't1Xyz000000000000000000000000000000' }),
    );
    expect(getByTestId('send.confirm.zns-public')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that the review has no public name note when the name points at a shielded address', () => {
    const { queryByTestId } = render(confirmUi({}));
    expect(queryByTestId('send.confirm.zns-public')).toBeNull();
  });

  test('Tests that the review has no public name note when a pasted transparent address has no name', () => {
    const { queryByTestId } = render(
      confirmUi({ to: 't1Xyz000000000000000000000000000000', alias: '' }),
    );
    expect(queryByTestId('send.confirm.zns-public')).toBeNull();
  });
});

describe('Confirm age of cached answers', () => {
  test('Tests that the review says how long ago the name was checked when its answer came from the cache', () => {
    const { getByTestId } = render(
      confirmUi({ checkedAt: { name: Date.now() - 4 * 60_000 } }),
    );
    expect(getByTestId('send.confirm.name-age')).toBeTruthy();
  });

  test('Tests that the review shows no age when the name answer just arrived', () => {
    const { queryByTestId } = render(
      confirmUi({ checkedAt: { name: Date.now() } }),
    );
    expect(queryByTestId('send.confirm.name-age')).toBeNull();
  });

  test('Tests that the review says how long ago the Zcash.me profile was checked when its answer came from the cache', () => {
    const { getByTestId } = render(
      confirmUi({
        checkedAt: { profile: Date.now() - 5 * 60_000 },
        zcashMe: { kind: 'verified', profile },
      }),
    );
    expect(getByTestId('send.confirm.profile-age')).toBeTruthy();
  });

  test('Tests that the review shows no profile age when the Zcash.me check did not run', () => {
    const { queryByTestId } = render(
      confirmUi({
        checkedAt: { profile: Date.now() - 5 * 60_000 },
        zcashMe: { kind: 'unchecked', name: 'pepe' },
      }),
    );
    expect(queryByTestId('send.confirm.profile-age')).toBeNull();
  });
});
