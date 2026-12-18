jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: async () => ({}),
  forgetZnsPin: async () => ({}),
}));
jest.mock('@app/services/ZcashMeSentImpl', () => ({
  ...jest.requireActual('@app/services/ZcashMeSentImpl'),
  readZcashMeByName: async () => ({}),
}));

import 'react-native';
import React from 'react';
import { ZNS } from 'zcashname-sdk';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { OptionsPanelProvider } from '@app/context/optionsPanel';
import { AddressBook } from '@screens/AddressBook';
import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { remoteServer } from '@app/AppState/types/ServerType';
import { clearZnsCache } from '@app/uris/resolveZnsName';
import { clearZcashMeCache } from '@app/uris/zcashMeProfile';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const pepe = new AddressBookFileClass(
  'Pepe',
  'u1pepe',
  '#FFFFFF',
  false,
  ChainNameEnum.mainChainName,
  'ZEC',
  'pepe.zcash',
);

const fetchMock = jest.fn();
let listing: jest.SpyInstance;
let resolveOne: jest.SpyInstance;

const renderBook = (zcashMeCheck: boolean) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => key,
        addressBook: [pepe],
        walletChainName: ChainNameEnum.mainChainName,
        server: remoteServer(
          'https://example.test:443',
          ChainNameEnum.mainChainName,
        ),
        zcashMeCheck,
      }}
    >
      <OptionsPanelProvider>
        <AddressBook
          navigation={mockNavigation}
          route={{ key: 'Key-1', name: 'AddressBook', params: undefined }}
        />
      </OptionsPanelProvider>
    </ContextAppLoadedProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  clearZnsCache();
  clearZcashMeCache();
  global.fetch = fetchMock;
  fetchMock.mockResolvedValue({
    status: 200,
    headers: {
      get: (name: string) =>
        name === 'content-type' ? 'application/json' : null,
    },
    text: async () =>
      JSON.stringify({ address: 'u1pepe', address_verified: true }),
  });
  listing = jest
    .spyOn(ZNS.prototype, 'listAllRegistrations')
    .mockResolvedValue([{ name: 'pepe', address: 'u1pepe' }] as never);
  resolveOne = jest.spyOn(ZNS.prototype, 'resolveName');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AddressBook with the private ZNS lookup', () => {
  test('Tests that opening the book sends no request to any server when contacts hold ZNS names', async () => {
    renderBook(true);
    await waitFor(() =>
      expect(
        screen.getByTestId('addressbook.row.u1pepe.zcashme'),
      ).toHaveTextContent(/addressbook\.zcashme-unchecked/),
    );
    await act(async () => {
      await new Promise(done => setTimeout(done, 500));
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(listing).not.toHaveBeenCalled();
    expect(resolveOne).not.toHaveBeenCalled();
  });

  test('Tests that Check now sends the name to Zcash.me alone and the ZNS indexer receives nothing when the user presses it', async () => {
    renderBook(true);
    const check = await waitFor(() =>
      screen.getByTestId('addressbook.row.u1pepe.zcashme-check'),
    );
    await act(async () => {
      fireEvent.press(check);
    });
    await waitFor(() =>
      expect(
        screen.getByTestId('addressbook.row.u1pepe.zcashme'),
      ).toHaveTextContent(/addressbook\.zcashme-verified/),
    );
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'https://zcash.me/api/lookup/pepe',
    ]);
    expect(listing).not.toHaveBeenCalled();
    expect(resolveOne).not.toHaveBeenCalled();
  });

  test('Tests that the book sends no request and offers no Check now when the Zcash.me check is off', async () => {
    renderBook(false);
    await act(async () => {
      await new Promise(done => setTimeout(done, 500));
    });
    expect(
      screen.queryByTestId('addressbook.row.u1pepe.zcashme-check'),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(listing).not.toHaveBeenCalled();
  });
});
