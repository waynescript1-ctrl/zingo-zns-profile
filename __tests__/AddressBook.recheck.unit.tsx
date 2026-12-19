const mockReadPins = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: () => mockReadPins(),
  forgetZnsPin: jest.fn(async () => ({})),
}));
const mockReadDays = jest.fn();
const mockMark = jest.fn();
jest.mock('@app/services/ZnsCheckedImpl', () => ({
  readZnsCheckedDays: () => mockReadDays(),
  markZnsChecked: (name: string, day: number) => mockMark(name, day),
  forgetZnsChecked: jest.fn(async () => ({})),
}));
const mockResolve = jest.fn();
jest.mock('@app/uris/resolveZnsName', () => ({
  ...jest.requireActual('@app/uris/resolveZnsName'),
  resolveZnsName: (...args: unknown[]) => mockResolve(...args),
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
import { pinOf } from '@app/uris/znsPin';
import { dayOf } from '@app/uris/znsRecheckDue';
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
const today = dayOf(Date.now());
const ROW = 'addressbook.row.u1pepe.zns-recheck';

const renderBook = () =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => key,
        addressBook: [pepe, maria],
        walletChainName: ChainNameEnum.mainChainName,
        server: remoteServer(
          'https://example.test:443',
          ChainNameEnum.mainChainName,
        ),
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

const settle = async () => {
  await act(async () => {});
};

beforeEach(() => {
  jest.clearAllMocks();
  mockReadPins.mockResolvedValue({ pepe: pinOf('u1pepe') });
  mockReadDays.mockResolvedValue({ pepe: today - 31 });
  mockMark.mockImplementation(async (name: string, day: number) => ({
    [name]: day,
  }));
  mockResolve.mockResolvedValue({ ok: true, address: 'u1pepe' });
});

describe('AddressBook reminder to check a pinned name again', () => {
  test('Tests that a pinned name last checked 31 days ago shows Check again and sends nothing by itself', async () => {
    renderBook();
    await waitFor(() => expect(screen.getByTestId(ROW)).toBeTruthy());
    expect(screen.getByTestId(`${ROW}-due`)).toBeTruthy();
    expect(mockResolve).not.toHaveBeenCalled();
  });

  test('Tests that a pinned name checked 29 days ago shows no reminder', async () => {
    mockReadDays.mockResolvedValue({ pepe: today - 29 });
    renderBook();
    await settle();
    expect(screen.queryByTestId(ROW)).toBeNull();
  });

  test('Tests that a contact name with no pin shows no reminder', async () => {
    mockReadDays.mockResolvedValue({});
    renderBook();
    await settle();
    expect(
      screen.queryByTestId('addressbook.row.u1maria.zns-recheck'),
    ).toBeNull();
  });

  test('Tests that a pinned name with no recorded check is due', async () => {
    mockReadDays.mockResolvedValue({});
    renderBook();
    await waitFor(() => expect(screen.getByTestId(`${ROW}-due`)).toBeTruthy());
  });

  test('Tests that a check that finds the paid address records today and the reminder turns into the result', async () => {
    renderBook();
    const button = await waitFor(() => screen.getByTestId(ROW));
    await act(async () => {
      fireEvent.press(button);
    });
    await settle();
    expect(mockResolve).toHaveBeenCalledWith(
      'pepe.zcash',
      ChainNameEnum.mainChainName,
      expect.objectContaining({ fresh: true }),
    );
    expect(mockMark).toHaveBeenCalledWith('pepe', today);
    expect(screen.getByTestId(`${ROW}-current`)).toBeTruthy();
    expect(screen.queryByTestId(ROW)).toBeNull();
  });

  test('Tests that a check that finds another address warns and records nothing', async () => {
    mockResolve.mockResolvedValue({ ok: true, address: 'u1thief' });
    renderBook();
    const button = await waitFor(() => screen.getByTestId(ROW));
    await act(async () => {
      fireEvent.press(button);
    });
    await settle();
    expect(screen.getByTestId(`${ROW}-changed`)).toBeTruthy();
    expect(mockMark).not.toHaveBeenCalled();
  });

  test('Tests that a check the service does not answer offers the button again and records nothing', async () => {
    mockResolve.mockResolvedValue({ ok: false, reason: 'network' });
    renderBook();
    const button = await waitFor(() => screen.getByTestId(ROW));
    await act(async () => {
      fireEvent.press(button);
    });
    await settle();
    expect(screen.getByTestId(`${ROW}-unchecked`)).toBeTruthy();
    expect(screen.getByTestId(ROW)).toBeTruthy();
    expect(mockMark).not.toHaveBeenCalled();
  });

  test('Tests that a name nobody holds any more says so', async () => {
    mockResolve.mockResolvedValue({ ok: false, reason: 'not-found' });
    renderBook();
    const button = await waitFor(() => screen.getByTestId(ROW));
    await act(async () => {
      fireEvent.press(button);
    });
    await settle();
    expect(screen.getByTestId(`${ROW}-gone`)).toBeTruthy();
  });
});
