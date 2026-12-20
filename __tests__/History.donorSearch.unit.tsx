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

// Each test renders the whole History screen several times; under a full parallel run
// on a slow machine one test can pass 5 s.
jest.setTimeout(20000);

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
  vt('in-vote', ValueTransferKindEnum.Received, [
    'AQ1|baspana-almaty|VOTE|P1|7KQ2M9XD|yes|0.7NS9NANXQWWV3HWA',
  ]),
  vt('out-donation', ValueTransferKindEnum.Sent, [
    'AQ1|auyl-mektep|05VA0QHP|hi',
  ]),
  vt('out-spend', ValueTransferKindEnum.Sent, ['AQ1|baspana-almaty|OUT|rent']),
  vt('plain', ValueTransferKindEnum.Received, ['7KQ2M9XD']),
];

beforeEach(() => {
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
});

const renderFundHistory = async () => {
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
  expect(screen.queryByTestId('history.donor-search')).toBeNull();
  fireEvent.press(screen.getByTestId('history.filters'));
  fireEvent.press(screen.getByTestId('history.filter.fund'));
  fireEvent.press(screen.getByTestId('history.filter.apply'));
  await act(async () => {});
};

const search = async (query: string) => {
  fireEvent.changeText(screen.getByTestId('history.donor-search'), query);
  await act(async () => {});
};

test('Tests that the donor code field keeps the donations and votes of the receipt code when the Fund memos filter is on. The spend and the plain memo with the same text drop out.', async () => {
  await renderFundHistory();
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(4);

  await search('7kq2-m9xd-f');
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(2);
  expect(screen.queryByTestId('history.donor-search.mismatch')).toBeNull();

  await search('O5VA');
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(1);

  await search('');
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(4);
});

test('Tests that one hint line shows when the check symbol differs from the code. A word of nine letters shows no hint.', async () => {
  await renderFundHistory();

  await search('7KQ2-M9XD-Z');
  expect(screen.getByTestId('history.donor-search.mismatch')).toHaveTextContent(
    'history.donor-search-mismatch',
  );
  expect(screen.getAllByTestId('history.donor-search.mismatch')).toHaveLength(
    1,
  );
  expect(screen.queryAllByTestId(/^vt-\d+$/)).toHaveLength(0);

  await search('donations');
  expect(screen.queryByTestId('history.donor-search.mismatch')).toBeNull();
});

test('Tests that the field and its query leave when the filter is cleared. Turning Fund memos on again shows an empty field.', async () => {
  await renderFundHistory();
  await search('7KQ2');
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(2);

  fireEvent.press(screen.getByTestId('history.filter.clear'));
  await act(async () => {});
  expect(screen.queryByTestId('history.donor-search')).toBeNull();
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(5);

  fireEvent.press(screen.getByTestId('history.filters'));
  fireEvent.press(screen.getByTestId('history.filter.fund'));
  fireEvent.press(screen.getByTestId('history.filter.apply'));
  await act(async () => {});
  expect(screen.getByTestId('history.donor-search')).toHaveProp('value', '');
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(4);
});
