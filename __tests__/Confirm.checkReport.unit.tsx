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
import Clipboard from '@react-native-clipboard/clipboard';
import { checkReport } from '@screens/Confirm/components/CheckedSummary';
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
import type { ReviewLabel } from '@app/uris/checkedSummary';
import type { ReviewLookups } from '@app/uris/paymentLeaks';
import type { ZnsCheck } from '@app/uris/recheckZnsContact';
import type { ZcashMeCheck } from '@app/uris/zcashMeProfile';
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
  znsCheck?: ZnsCheck;
  zcashMe?: ZcashMeCheck;
};

const ADDRESS =
  'u1l9f0l4348negsncgr9pxd9d3qgm4yca9pj3ecx0zvh4hkje8vd0zjq2y8xj4nq3';
const MEMO = 'Rent for December, flat 12';

const confirmUi = ({
  alias = 'pepe.zec',
  lookups,
  checkedAt,
  znsPin,
  label,
  znsCheck,
  zcashMe,
}: Setup) => {
  const page = new SendPageStateClass(new ToAddrClass(0));
  page.toaddr.to = ADDRESS;
  page.toaddr.memo = MEMO;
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
        znsCheck,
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

/** The text Copy check report put on the clipboard. */
const copied = (view: ReturnType<typeof render>): string => {
  fireEvent.press(view.getByTestId('send.confirm.checked.copy'));
  return jest.mocked(Clipboard.setString).mock.calls.at(-1)?.[0] ?? '';
};

beforeEach(() => jest.clearAllMocks());

describe('Confirm check report', () => {
  test('Tests that the copied report holds the rows and the app version when a typed name was looked up over Nym.', () => {
    const report = copied(
      render(
        confirmUi({
          lookups: { name: 'nym' },
          checkedAt: { name: Date.now() - 3 * 60_000 },
          znsPin: { kind: 'same' },
        }),
      ),
    );
    expect(report.split('\n')).toEqual([
      'Zingo check report',
      'App version 2.0.19 (307)',
      'Name: pepe.zec',
      'Came from: Typed in To',
      'Looked up: Over Nym',
      'Answer: 3 min old',
      'Saved address: Same as this address',
    ]);
  });

  test('Tests that the copied report holds no address and no memo when the payment has both.', () => {
    for (const setup of [
      { lookups: { name: 'clearnet' as const } },
      {
        alias: '',
        label: {
          check: { kind: 'match' as const, alias: 'aaron.zec' },
          route: 'clearnet' as const,
          at: Date.now(),
        },
      },
    ]) {
      const view = render(confirmUi(setup));
      const report = copied(view);
      expect(report).not.toContain(ADDRESS.slice(0, 12));
      expect(report).not.toContain(ADDRESS.slice(-12));
      expect(report).not.toContain('Rent');
      expect(report).not.toMatch(/\b(u1|zs1|t1)[0-9a-z]{10,}/i);
      view.unmount();
    }
  });

  test('Tests that the copied report holds no address, no memo and no registration txid when every warning of a moved name shows. The report keeps only the rows of facts.', () => {
    const previous =
      'u1previousaddresspreviousaddresspreviousaddresspreviousaddress99';
    const profileAddress =
      'u1profileaddressprofileaddressprofileaddressprofileaddress7777';
    const txid = 'c0ffee'.repeat(10) + 'abcd';
    const report = copied(
      render(
        confirmUi({
          lookups: { name: 'clearnet' },
          checkedAt: { name: Date.now() },
          znsPin: { kind: 'reregistered', name: 'pepe', moved: true },
          znsCheck: {
            kind: 'changed',
            alias: 'pepe.zec',
            previous,
            address: ADDRESS,
            registration: { txid, height: 2_000_000 },
          },
          zcashMe: {
            kind: 'other-address',
            profile: {
              username: 'pepe',
              address: profileAddress,
              addressVerified: true,
              links: [],
            },
          },
        }),
      ),
    );
    for (const secret of [ADDRESS, previous, profileAddress, txid]) {
      expect(report).not.toContain(secret.slice(0, 10));
      expect(report).not.toContain(secret.slice(-10));
    }
    expect(report).not.toContain('Rent');
    expect(report).not.toMatch(/[0-9A-Za-z]{26,}/);
    expect(report.split('\n')).toEqual([
      'Zingo check report',
      'App version 2.0.19 (307)',
      'Name: pepe.zec',
      'Came from: Typed in To',
      'Looked up: Directly, over the open internet',
      'Answer: Less than a minute old',
      'Saved address: Name registered again since',
    ]);
  });

  test('Tests that a row whose value reads like an address is left out when the report is built. A long request label could carry one.', () => {
    expect(
      checkReport('Title', 'App version 1', [
        { label: 'Name', value: ADDRESS },
        { label: 'Answer', value: 'No answer' },
      ]),
    ).toBe('Title\nApp version 1\nAnswer: No answer');
  });
});
