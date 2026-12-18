/** The sheet draws its handle, which holds the History title bar and its filter button. */
jest.mock('@gorhom/bottom-sheet', () => {
  const actual = jest.requireActual('../__mocks__/@gorhom/bottom-sheet');
  const { Fragment, createElement } = require('react');
  return {
    ...actual,
    __esModule: true,
    default: ({
      children,
      handleComponent,
    }: {
      children: unknown;
      handleComponent?: () => unknown;
    }) =>
      createElement(
        Fragment,
        {},
        handleComponent ? createElement(handleComponent) : null,
        children,
      ),
  };
});

/** The list draws every row: jest gives RecyclerListView no layout. */
jest.mock('recyclerlistview', () => {
  const actual = jest.requireActual('recyclerlistview');
  const { createElement, Fragment } = require('react');
  return {
    ...actual,
    RecyclerListView: ({
      dataProvider,
      rowRenderer,
    }: {
      dataProvider: { getAllData: () => unknown[] };
      rowRenderer: (type: number, item: unknown, i: number) => unknown;
    }) =>
      createElement(
        Fragment,
        {},
        ...dataProvider
          .getAllData()
          .map((item, i) =>
            createElement(Fragment, { key: i }, rowRenderer(0, item, i)),
          ),
      ),
  };
});

import 'react-native';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import History from '@screens/History';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, ValueTransferKindEnum } from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import { HomeTabScreenProps } from '@app/types';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const props: HomeTabScreenProps<'History'> = {
  navigation: mockNavigation,
  route: { key: 'Key-1', name: Route.History, params: undefined },
};

const vt = (
  txid: string,
  kind: ValueTransferKindEnum,
  memos: string[],
): ValueTransferType => ({
  txid,
  kind,
  confirmations: 10,
  blockheight: 1,
  time: 1_700_000_000,
  amount: 0.5,
  status: RPCValueTransfersStatusEnum.confirmed,
  address: 'u1fund',
  memos,
});

const transfers = [
  vt('in-donation', ValueTransferKindEnum.Received, [
    'AQ1|baspana-almaty|7KQ2M9XD|hi',
  ]),
  vt('out-spend', ValueTransferKindEnum.Sent, ['AQ1|baspana-almaty|OUT|rent']),
  vt('out-donation', ValueTransferKindEnum.Sent, [
    'AQ1|baspana-almaty|7KQ2M9XD|hi',
  ]),
  vt('in-spend', ValueTransferKindEnum.Received, [
    'AQ1|baspana-almaty|OUT|rent',
  ]),
  vt('plain', ValueTransferKindEnum.Received, ['thanks']),
];

beforeEach(() => {
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
});

test('Tests that the Fund memos filter keeps only the transfers with an AQ1 tag. A received spend credits nobody and drops out with the plain memo.', async () => {
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        valueTransfers: transfers,
        addresses: mockAddresses,
        translate: (key: string) => key,
        info: mockInfo,
        totalBalance: mockTotalBalance,
      }}
    >
      <History {...props} />
    </ContextAppLoadedProvider>,
  );
  await act(async () => {});
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(5);

  fireEvent.press(screen.getByTestId('history.filters'));
  fireEvent.press(screen.getByTestId('history.filter.fund'));
  fireEvent.press(screen.getByTestId('history.filter.apply'));
  await act(async () => {});

  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(3);
  expect(screen.getByTestId('history.filter.bar')).toHaveTextContent(
    /history\.filter-fund/,
  );
});
