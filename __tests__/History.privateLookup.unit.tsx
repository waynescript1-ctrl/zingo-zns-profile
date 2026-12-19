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
import { ZNS } from 'zcashname-sdk';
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
  amount: number,
): ValueTransferType => ({
  txid,
  kind,
  confirmations: 10,
  blockheight: 1,
  time: 1_700_000_000,
  amount,
  status: RPCValueTransfersStatusEnum.confirmed,
  address: 'u1fund',
  memos,
});

const transfers = [
  vt(
    'in-donation',
    ValueTransferKindEnum.Received,
    ['AQ1|baspana-almaty|7KQ2M9XD|hi'],
    1.5,
  ),
  vt(
    'in-vote',
    ValueTransferKindEnum.Received,
    ['AQ1|baspana-almaty|VOTE|P1|7KQ2M9XD|yes|0.7NS9NANXQWWV3HWA'],
    0.0001,
  ),
  vt(
    'out-donation',
    ValueTransferKindEnum.Sent,
    ['AQ1|auyl-mektep|05VA0QHP|hi'],
    0.25,
  ),
  vt(
    'out-spend',
    ValueTransferKindEnum.Sent,
    ['AQ1|baspana-almaty|OUT|rent'],
    1,
  ),
  vt('plain', ValueTransferKindEnum.Received, ['7KQ2M9XD'], 3),
];

const fetchMock = jest.fn();
let listing: jest.SpyInstance;
let resolveOne: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
  global.fetch = fetchMock;
  listing = jest.spyOn(ZNS.prototype, 'listAllRegistrations');
  resolveOne = jest.spyOn(ZNS.prototype, 'resolveName');
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('Tests that the donor code search and the campaign totals send no request to any server when the user types a code and picks a campaign.', async () => {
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
  fireEvent.press(screen.getByTestId('history.filters'));
  fireEvent.press(screen.getByTestId('history.filter.fund'));
  fireEvent.press(screen.getByTestId('history.filter.apply'));
  await act(async () => {});

  fireEvent.changeText(screen.getByTestId('history.donor-search'), '7KQ2');
  await act(async () => {});
  fireEvent.press(screen.getByTestId('history.campaign.baspana-almaty'));
  await act(async () => {});
  expect(screen.getAllByTestId(/^vt-\d+$/)).toHaveLength(2);
  fireEvent.press(screen.getByTestId('history.campaign-clear'));
  await act(async () => {});

  expect(fetchMock).not.toHaveBeenCalled();
  expect(listing).not.toHaveBeenCalled();
  expect(resolveOne).not.toHaveBeenCalled();
});
