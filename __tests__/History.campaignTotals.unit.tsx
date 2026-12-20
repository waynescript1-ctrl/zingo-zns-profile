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

beforeEach(() => {
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
});

const turnFundOn = async () => {
  fireEvent.press(screen.getByTestId('history.filters'));
  fireEvent.press(screen.getByTestId('history.filter.fund'));
  fireEvent.press(screen.getByTestId('history.filter.apply'));
  await act(async () => {});
};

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
  expect(screen.queryByTestId('history.campaigns')).toBeNull();
  await turnFundOn();
};

const rows = () => screen.queryAllByTestId(/^vt-\d+$/);

test('Tests that the campaign block lists the campaigns with donations when the Fund memos filter is on. The campaign with the larger received total comes first.', async () => {
  await renderFundHistory();
  const lines = screen.getAllByTestId(/^history\.campaign\.[a-z-]+$/);
  expect(lines.map(line => line.props.testID)).toEqual([
    'history.campaign.baspana-almaty',
    'history.campaign.auyl-mektep',
  ]);
});

test('Tests that a tap on a campaign line narrows the list to that campaign when the block shows it. The chip clears it.', async () => {
  await renderFundHistory();
  expect(rows()).toHaveLength(4);

  fireEvent.press(screen.getByTestId('history.campaign.baspana-almaty'));
  await act(async () => {});
  expect(rows()).toHaveLength(3);
  expect(screen.getByTestId('history.campaign-chip')).toHaveTextContent(
    'baspana-almaty',
  );
  expect(screen.queryByTestId('history.campaigns')).toBeNull();

  fireEvent.press(screen.getByTestId('history.campaign-clear'));
  await act(async () => {});
  expect(rows()).toHaveLength(4);
  expect(screen.getByTestId('history.campaigns')).toBeTruthy();
});

test('Tests that the block counts only the donations of the typed donor code when the donor code field holds one.', async () => {
  await renderFundHistory();
  fireEvent.changeText(screen.getByTestId('history.donor-search'), 'O5VA');
  await act(async () => {});
  expect(
    screen
      .getAllByTestId(/^history\.campaign\.[a-z-]+$/)
      .map(line => line.props.testID),
  ).toEqual(['history.campaign.auyl-mektep']);
});

test('Tests that the chosen campaign leaves when the filter is cleared. Fund memos on again shows the whole block.', async () => {
  await renderFundHistory();
  fireEvent.press(screen.getByTestId('history.campaign.auyl-mektep'));
  await act(async () => {});
  expect(rows()).toHaveLength(1);

  fireEvent.press(screen.getByTestId('history.filter.clear'));
  await act(async () => {});
  expect(rows()).toHaveLength(5);

  await turnFundOn();
  expect(screen.queryByTestId('history.campaign-chip')).toBeNull();
  expect(rows()).toHaveLength(4);
});
