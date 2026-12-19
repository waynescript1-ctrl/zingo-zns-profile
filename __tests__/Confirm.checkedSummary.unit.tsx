// The review sums up what was checked about the name or request label behind a payment.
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
import type { ZnsPinCheck } from '@app/uris/znsPin';
import type { ZnsFreshCheck } from '@app/uris/znsAge';
import type { ReviewLabel } from '@app/uris/checkedSummary';
import type { ReviewLookups } from '@app/uris/paymentLeaks';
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

type Setup = {
  alias?: string;
  lookups?: ReviewLookups;
  checkedAt?: { name?: number };
  znsPin?: ZnsPinCheck;
  label?: ReviewLabel;
  znsFresh?: ZnsFreshCheck;
};

const confirmUi = ({
  alias = 'pepe.zec',
  lookups,
  checkedAt,
  znsPin,
  label,
  znsFresh,
}: Setup) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = 'u1new';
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
        lookups,
        checkedAt,
        znsPin,
        label,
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
  return (
    <ContextAppLoadedProvider value={state}>
      <Confirm {...props} />
    </ContextAppLoadedProvider>
  );
};

describe('Confirm summary of what was checked', () => {
  test('Tests that a typed name shows its name, source, route, answer age and pin when the name was looked up over Nym', () => {
    const { getByTestId } = render(
      confirmUi({
        lookups: { name: 'nym' },
        checkedAt: { name: Date.now() - 3 * 60_000 },
        znsPin: { kind: 'same' },
      }),
    );
    expect(getByTestId('send.confirm.checked')).toHaveTextContent(
      'What was checked',
      { exact: false },
    );
    const row = (id: string, text: string) =>
      expect(getByTestId(`send.confirm.checked.${id}`)).toHaveTextContent(
        text,
        { exact: false },
      );
    row('name', 'pepe.zec');
    row('source', 'Typed in To');
    row('route', 'Over Nym');
    row('answer', '3 min old');
    row('pin', 'Same as this address');
  });

  test('Tests that the registration age row reads Unknown when the chain tip was unknown. The row is absent otherwise.', () => {
    const shown = render(
      confirmUi({
        lookups: { name: 'nym' },
        znsFresh: { kind: 'age-unknown', name: 'pepe' },
      }),
    );
    const age = shown.getByTestId('send.confirm.checked.age');
    expect(age).toHaveTextContent('Registration age', { exact: false });
    expect(age).toHaveTextContent('Unknown', { exact: false });
    shown.unmount();
    const plain = render(confirmUi({ lookups: { name: 'nym' } }));
    expect(plain.queryByTestId('send.confirm.checked.age')).toBeNull();
  });

  test('Tests that a name never looked up reads not asked and no answer when no lookup ran', () => {
    const { getByTestId } = render(confirmUi({}));
    expect(getByTestId('send.confirm.checked.route')).toHaveTextContent(
      'Not asked',
      { exact: false },
    );
    expect(getByTestId('send.confirm.checked.answer')).toHaveTextContent(
      'No answer',
      { exact: false },
    );
  });

  test('Tests that a request label shows the label check and no pin when the payment has no name', () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi({
        alias: '',
        label: {
          check: { kind: 'mismatch', alias: 'aaron.zec' },
          route: 'clearnet',
          at: Date.now(),
        },
      }),
    );
    expect(getByTestId('send.confirm.checked.source')).toHaveTextContent(
      'Payment request (QR code or link)',
      { exact: false },
    );
    expect(getByTestId('send.confirm.checked.route')).toHaveTextContent(
      'Directly, over the open internet',
      { exact: false },
    );
    expect(getByTestId('send.confirm.checked.answer')).toHaveTextContent(
      'Less than a minute old',
      { exact: false },
    );
    expect(getByTestId('send.confirm.checked.label')).toHaveTextContent(
      'Points to another address',
      { exact: false },
    );
    expect(queryByTestId('send.confirm.checked.pin')).toBeNull();
  });

  test('Tests that the review shows no summary when a pasted address had no name and no label', () => {
    const { queryByTestId } = render(confirmUi({ alias: '' }));
    expect(queryByTestId('send.confirm.checked')).toBeNull();
  });
});
