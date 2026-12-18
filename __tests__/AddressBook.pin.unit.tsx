const mockReadPins = jest.fn();
const mockForget = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: () => mockReadPins(),
  forgetZnsPin: (name: string) => mockForget(name),
}));

import 'react-native';
import React from 'react';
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
import { pinFingerprint } from '@app/uris/znsPin';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const contact = (label: string, address: string, znsAlias?: string) =>
  new AddressBookFileClass(
    label,
    address,
    '#FFFFFF',
    false,
    ChainNameEnum.mainChainName,
    'ZEC',
    znsAlias,
  );

const pepe = contact('Pepe', 'u1pepe', 'pepe.zcash');
const maria = contact('Maria', 'u1maria', 'maria.zec');
const lolo = contact('Lolo', 'u1lolo');

const renderBook = (addLastSnackbar = jest.fn(), pick = false) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => key,
        addressBook: [pepe, maria, lolo],
        walletChainName: ChainNameEnum.mainChainName,
        server: remoteServer(
          'https://example.test:443',
          ChainNameEnum.mainChainName,
        ),
        addLastSnackbar,
      }}
    >
      <OptionsPanelProvider>
        <AddressBook
          navigation={mockNavigation}
          route={{
            key: 'Key-1',
            name: 'AddressBook',
            params: pick ? { pick: 'send.contact' } : undefined,
          }}
        />
      </OptionsPanelProvider>
    </ContextAppLoadedProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockReadPins.mockResolvedValue({ pepe: pinFingerprint('u1pepe') });
  mockForget.mockResolvedValue({});
});

describe('AddressBook ZNS pin', () => {
  test('Tests that the forget action shows only for a contact whose ZNS name has a pinned address', async () => {
    renderBook();
    await waitFor(() =>
      expect(
        screen.getByTestId('addressbook.row.u1pepe.forget-pin'),
      ).toBeTruthy(),
    );
    expect(
      screen.queryByTestId('addressbook.row.u1maria.forget-pin'),
    ).toBeNull();
    expect(
      screen.queryByTestId('addressbook.row.u1lolo.forget-pin'),
    ).toBeNull();
  });

  test('Tests that the forget action drops the pin of the bare name, says so and leaves the row', async () => {
    const addLastSnackbar = jest.fn();
    renderBook(addLastSnackbar);
    const forget = await waitFor(() =>
      screen.getByTestId('addressbook.row.u1pepe.forget-pin'),
    );
    await act(async () => {
      fireEvent.press(forget);
    });
    expect(mockForget).toHaveBeenCalledWith('pepe');
    expect(addLastSnackbar).toHaveBeenCalledWith(
      expect.stringContaining('addressbook.forget-pin-done'),
      expect.anything(),
    );
    expect(
      screen.queryByTestId('addressbook.row.u1pepe.forget-pin'),
    ).toBeNull();
  });

  test('Tests that no forget action shows when the pins cannot be read', async () => {
    mockReadPins.mockRejectedValue(new Error('storage'));
    renderBook();
    await act(async () => {});
    expect(
      screen.queryByTestId('addressbook.row.u1pepe.forget-pin'),
    ).toBeNull();
  });

  test('Tests that the row keeps its forget action and no toast shows when the pin cannot be dropped', async () => {
    mockForget.mockRejectedValue(new Error('storage'));
    const addLastSnackbar = jest.fn();
    renderBook(addLastSnackbar);
    const forget = await waitFor(() =>
      screen.getByTestId('addressbook.row.u1pepe.forget-pin'),
    );
    await act(async () => {
      fireEvent.press(forget);
    });
    expect(addLastSnackbar).not.toHaveBeenCalled();
    expect(
      screen.getByTestId('addressbook.row.u1pepe.forget-pin'),
    ).toBeTruthy();
  });

  test('Tests that the book offers no forget action when it was opened to pick an address', async () => {
    renderBook(jest.fn(), true);
    await act(async () => {});
    expect(
      screen.queryByTestId('addressbook.row.u1pepe.forget-pin'),
    ).toBeNull();
  });
});
