jest.mock('@app/services/ZnsPinImpl', () => ({
  readZnsPins: async () => ({}),
  forgetZnsPin: async () => ({}),
}));
const mockByName = jest.fn();
jest.mock('@app/services/ZcashMeSentImpl', () => ({
  ...jest.requireActual('@app/services/ZcashMeSentImpl'),
  readZcashMeByName: () => mockByName(),
}));
const mockLookup = jest.fn();
const mockPeek = jest.fn();
jest.mock('@app/uris/zcashMeProfile', () => ({
  ...jest.requireActual('@app/uris/zcashMeProfile'),
  lookupZcashMe: (...args: unknown[]) => mockLookup(...args),
  peekZcashMe: (...args: unknown[]) => mockPeek(...args),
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
const lolo = contact('Lolo', 'u1lolo');
const kiki = contact('Kiki', 'u1kiki', 'kiki.zec');

type Setup = {
  zcashMeCheck?: boolean;
  chain?: ChainNameEnum;
  pick?: boolean;
  book?: AddressBookFileClass[];
};

const renderBook = ({
  zcashMeCheck = true,
  chain = ChainNameEnum.mainChainName,
  pick = false,
  book = [pepe, lolo],
}: Setup = {}) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => key,
        addressBook: book,
        walletChainName: chain,
        server: remoteServer('https://example.test:443', chain),
        zcashMeCheck,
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

const line = () => screen.queryByTestId('addressbook.row.u1pepe.zcashme');

beforeEach(() => {
  jest.clearAllMocks();
  mockByName.mockResolvedValue({});
  mockPeek.mockReturnValue(undefined);
  mockLookup.mockResolvedValue({
    kind: 'profile',
    profile: {
      username: 'pepe',
      address: 'u1pepe',
      addressVerified: true,
      links: [],
    },
  });
});

describe('AddressBook Zcash.me line', () => {
  test('Tests that a contact with a ZNS name shows the outcome of its last payment and the book asks no one when it opens', async () => {
    mockByName.mockResolvedValue({
      pepe: { kind: 'other-address', username: 'pepe' },
    });
    renderBook();
    await waitFor(() =>
      expect(line()).toHaveTextContent(/history\.zcashme-other-address/),
    );
    expect(mockLookup).not.toHaveBeenCalled();
    expect(screen.queryByTestId('addressbook.row.u1lolo.zcashme')).toBeNull();
  });

  test('Tests that a name asked this session shows the fresh answer when the cache holds it', async () => {
    mockPeek.mockImplementation((name: string) =>
      name === 'pepe.zcash' || name === 'pepe'
        ? { kind: 'not-found' }
        : undefined,
    );
    renderBook();
    await waitFor(() =>
      expect(line()).toHaveTextContent(/addressbook\.zcashme-none/),
    );
  });

  test('Tests that Check now asks Zcash.me once and shows the answer when the user presses it', async () => {
    renderBook();
    await waitFor(() =>
      expect(line()).toHaveTextContent(/addressbook\.zcashme-unchecked/),
    );
    await act(async () => {
      fireEvent.press(
        screen.getByTestId('addressbook.row.u1pepe.zcashme-check'),
      );
    });
    expect(mockLookup).toHaveBeenCalledTimes(1);
    expect(mockLookup).toHaveBeenCalledWith('pepe');
    expect(line()).toHaveTextContent(/addressbook\.zcashme-verified/);
  });

  test('Tests that a Check now without an answer says Zcash.me did not answer', async () => {
    mockLookup.mockResolvedValue({ kind: 'network' });
    renderBook();
    const check = await waitFor(() =>
      screen.getByTestId('addressbook.row.u1pepe.zcashme-check'),
    );
    await act(async () => {
      fireEvent.press(check);
    });
    expect(line()).toHaveTextContent(/addressbook\.zcashme-no-answer/);
  });

  test('Tests that a Check now the mixnet could not carry shows the mixnet message of the Send review when private lookups are on', async () => {
    mockLookup.mockResolvedValue({ kind: 'mixnet' });
    renderBook();
    const check = await waitFor(() =>
      screen.getByTestId('addressbook.row.u1pepe.zcashme-check'),
    );
    await act(async () => {
      fireEvent.press(check);
    });
    expect(line()).toHaveTextContent(/send\.zcashme-mixnet/);
    expect(line()).not.toHaveTextContent(/no-answer/);
  });

  test('Tests that the switch off hides Check now and keeps a known outcome when Zcash.me checks are off', async () => {
    mockByName.mockResolvedValue({
      pepe: { kind: 'verified', username: 'pepe' },
    });
    renderBook({ zcashMeCheck: false });
    await waitFor(() =>
      expect(line()).toHaveTextContent(/history\.zcashme-verified/),
    );
    expect(
      screen.queryByTestId('addressbook.row.u1pepe.zcashme-check'),
    ).toBeNull();
  });

  test('Tests that the switch off shows no line for a name that was never checked', async () => {
    renderBook({ zcashMeCheck: false });
    await act(async () => {});
    expect(line()).toBeNull();
  });

  test('Tests that a testnet wallet shows no Zcash.me line', async () => {
    mockByName.mockResolvedValue({
      pepe: { kind: 'verified', username: 'pepe' },
    });
    renderBook({ chain: ChainNameEnum.testChainName });
    await act(async () => {});
    expect(line()).toBeNull();
  });

  test('Tests that Check now names the profile it checks for a screen reader', async () => {
    renderBook();
    const check = await waitFor(() =>
      screen.getByTestId('addressbook.row.u1pepe.zcashme-check'),
    );
    expect(check.props.accessibilityLabel).toBe(
      'addressbook.zcashme-check, @pepe',
    );
  });

  test('Tests that the book shows no Zcash.me line when it was opened to pick an address', async () => {
    mockByName.mockResolvedValue({
      pepe: { kind: 'verified', username: 'pepe' },
    });
    renderBook({ pick: true });
    await act(async () => {});
    expect(line()).toBeNull();
  });

  test('Tests that each contact keeps its Check now busy until its own answer comes when two checks run at once', async () => {
    const answers: Record<string, (lookup: unknown) => void> = {};
    mockLookup.mockImplementation(
      (name: string) =>
        new Promise(resolve => {
          answers[name] = resolve;
        }),
    );
    renderBook({ book: [pepe, kiki] });
    const pepeCheck = () =>
      screen.getByTestId('addressbook.row.u1pepe.zcashme-check');
    const kikiCheck = () =>
      screen.getByTestId('addressbook.row.u1kiki.zcashme-check');
    await waitFor(() => pepeCheck());
    await act(async () => {
      fireEvent.press(pepeCheck());
    });
    await act(async () => {
      fireEvent.press(kikiCheck());
    });
    expect(pepeCheck().props.accessibilityState.busy).toBe(true);
    expect(kikiCheck().props.accessibilityState.busy).toBe(true);
    await act(async () => {
      answers.pepe({ kind: 'not-found' });
    });
    expect(pepeCheck().props.accessibilityState.busy).toBe(false);
    expect(kikiCheck().props.accessibilityState.busy).toBe(true);
    await act(async () => {
      answers.kiki({ kind: 'not-found' });
    });
    expect(kikiCheck().props.accessibilityState.busy).toBe(false);
  });
});
