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

const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  ...jest.requireActual('@app/walletBackend/utils/mixnetHttp'),
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
  mixnetLookupsAvailable: () => true,
}));

import 'react-native';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import { ZNS } from 'zcashname-sdk';
import History from '@screens/History';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import {
  AddressBookFileClass,
  ChainNameEnum,
  Route,
  ValueTransferKindEnum,
} from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import { HomeTabScreenProps } from '@app/types';
import { clearHistoryNames, rememberHistoryName } from '@app/uris/reverseZns';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockServer } from '../__mocks__/dataMocks/mockServer';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { watchConsole } from '../__mocks__/consoleQuiet';

watchConsole(['alice', 'bob.zcash', 'bob.zec']);

const props: HomeTabScreenProps<'History'> = {
  navigation: mockNavigation,
  route: { key: 'Key-1', name: Route.History, params: undefined },
};

const main = ChainNameEnum.mainChainName;
const ALICE = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const BOB = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lpppppppppppppppppppppppppp';
const NONAME = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lzzzzzzzzzzzzzzzzzzzzzzzzz';

const vt = (
  txid: string,
  kind: ValueTransferKindEnum,
  address: string,
): ValueTransferType => ({
  txid,
  kind,
  confirmations: 10,
  blockheight: 1,
  time: 1_700_000_000,
  amount: 0.5,
  status: RPCValueTransfersStatusEnum.confirmed,
  address,
  memos: [],
});

const transfers = [
  vt('to-alice', ValueTransferKindEnum.Sent, ALICE),
  vt('to-bob', ValueTransferKindEnum.Sent, BOB),
  vt('to-noname', ValueTransferKindEnum.Sent, NONAME),
  vt('from-alice', ValueTransferKindEnum.Received, ALICE),
];

const fetchMock = jest.fn();
const realFetch = global.fetch;

beforeAll(() => {
  global.fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
  clearHistoryNames();
  rememberHistoryName(main, ALICE, { kind: 'named', name: 'alice' });
  rememberHistoryName(main, BOB, { kind: 'named', name: 'bob', via: 'nym' });
  rememberHistoryName(main, NONAME, { kind: 'unnamed' });
});

const renderNameSearch = async (
  historyNames: boolean,
  addressBook: AddressBookFileClass[] = [],
) => {
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        valueTransfers: transfers,
        addresses: mockAddresses,
        translate: (key: string) => key,
        info: mockInfo,
        server: mockServer,
        totalBalance: mockTotalBalance,
        historyNames,
        addressBook,
      }}
    >
      <History {...props} />
    </ContextAppLoadedProvider>,
  );
  await act(async () => {});
  expect(screen.queryByTestId('history.name-search')).toBeNull();
  fireEvent.press(screen.getByTestId('history.filters'));
  fireEvent.press(screen.getByTestId('history.filter.name'));
  fireEvent.press(screen.getByTestId('history.filter.apply'));
  await act(async () => {});
};

const search = async (query: string) => {
  fireEvent.changeText(screen.getByTestId('history.name-search'), query);
  await act(async () => {});
};

const rows = () => screen.queryAllByTestId(/^vt-\d+$/);

test('Tests that the name search keeps the payments whose History name matches when names in History are on. Case, invisible edges and a wide dot do not matter.', async () => {
  await renderNameSearch(true);
  expect(rows()).toHaveLength(2);

  await search('ALICE');
  expect(rows()).toHaveLength(1);
  expect(screen.getByText('alice.zcash')).toBeTruthy();

  await search('\u200bBob\uff0ezcash');
  expect(rows()).toHaveLength(1);
  expect(screen.getByText('bob.zcash', { exact: false })).toBeTruthy();

  await search('carol');
  expect(rows()).toHaveLength(0);

  await search('');
  expect(rows()).toHaveLength(2);
});

test('Tests that typing in the name search sends nothing over the network when names in History are on. No fetch, mixnet or SDK call.', async () => {
  await renderNameSearch(true);
  fetchMock.mockClear();
  mockMixnetHttp.mockClear();
  const reverse = jest.spyOn(ZNS.prototype, 'resolveAddress');
  const forward = jest.spyOn(ZNS.prototype, 'resolveName');
  for (const query of ['a', 'al', 'alice', 'zz', 'bob.zec', '']) {
    await search(query);
  }
  expect(fetchMock).not.toHaveBeenCalled();
  expect(mockMixnetHttp).not.toHaveBeenCalled();
  expect(reverse).not.toHaveBeenCalled();
  expect(forward).not.toHaveBeenCalled();
});

test('Tests that the name search says names are off and filters nothing when names in History are off. Nothing is asked.', async () => {
  await renderNameSearch(false);
  expect(screen.getByTestId('history.name-search.off')).toHaveTextContent(
    'history.name-search-off',
  );
  await search('alice');
  expect(rows()).toHaveLength(4);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(mockMixnetHttp).not.toHaveBeenCalled();
});

test('Tests that a payment to a saved contact is not found by its ZNS name when the row shows the contact. Only names History shows match.', async () => {
  const contact = new AddressBookFileClass(
    'Robert',
    BOB,
    '#e35f36',
    false,
    main,
    'ZEC',
  );
  await renderNameSearch(true, [contact]);
  await search('bob');
  expect(rows()).toHaveLength(0);
});

test('Tests that the row draws the matched part of its ZNS name apart when the name search holds a query. Case and the suffix do not matter.', async () => {
  await renderNameSearch(true);
  expect(screen.queryByTestId('history.name-match')).toBeNull();

  await search('LIC');
  expect(screen.getByTestId('history.name-match')).toHaveTextContent('lic');
  expect(screen.getByText(/alice\.zcash/)).toBeTruthy();

  await search('bob.zec');
  expect(screen.getByTestId('history.name-match')).toHaveTextContent('bob');
});

test('Tests that no row draws a match when the user empties the name search. The name keeps its place in the row.', async () => {
  await renderNameSearch(true);
  await search('ali');
  expect(screen.getAllByTestId('history.name-match')).toHaveLength(1);

  await search('');
  expect(screen.queryByTestId('history.name-match')).toBeNull();
  expect(screen.getByText('alice.zcash')).toBeTruthy();
});

test('Tests that no row draws a match when names in History are off and the search holds a query', async () => {
  await renderNameSearch(false);
  await search('ali');
  expect(screen.queryByTestId('history.name-match')).toBeNull();
});
