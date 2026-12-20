import 'react-native';
import React from 'react';
import { render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import ContactRow from '@screens/AddressBook/components/ContactRow';
import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import en from '../app/translations/en.json';

const contact = (chain: ChainNameEnum, znsAlias?: string) =>
  new AddressBookFileClass(
    'Maria',
    'u1maria',
    '#e35f36',
    false,
    chain,
    'ZEC',
    znsAlias,
  );

const noop = () => {};
const translate = (key: string): TranslateType => {
  const [section, name] = key.split('.');
  const table: Record<string, unknown> = en;
  const part = table[section];
  const found =
    typeof part === 'object' && part !== null && name in part
      ? Object.getOwnPropertyDescriptor(part, name)?.value
      : undefined;
  return typeof found === 'string' ? found : key;
};

const row = (entry: AddressBookFileClass, open: boolean) =>
  render(
    <ContextAppLoadedProvider value={{ ...defaultAppContextLoaded, translate }}>
      <ContactRow
        contact={entry}
        first
        open={open}
        sendable
        swappable={false}
        editable
        flash={false}
        leaving={false}
        onToggle={noop}
        onSwipe={noop}
        onSend={noop}
        onSwap={noop}
        onCopy={noop}
        onEdit={noop}
        onDelete={noop}
        onLeft={noop}
      />
    </ContextAppLoadedProvider>,
  );

const ORIGIN = 'addressbook.row.u1maria.zns-origin';

describe('The ZNS name a contact was saved from', () => {
  test.each([
    [ChainNameEnum.mainChainName, 'mainnet'],
    [ChainNameEnum.testChainName, 'testnet'],
  ])(
    'Tests that an open row of a contact saved from maria.zcash on %s names the name and %s',
    (chain, network) => {
      const screen = row(contact(chain, 'maria.zcash'), true);
      expect(screen.getByTestId(ORIGIN)).toHaveTextContent(
        `Saved from the ZNS name maria.zcash on ${network}.`,
      );
    },
  );

  test('Tests that a closed row shows no origin line when the contact came from a name', () => {
    const screen = row(
      contact(ChainNameEnum.mainChainName, 'maria.zcash'),
      false,
    );
    expect(screen.queryByTestId(ORIGIN)).toBeNull();
  });

  test('Tests that an open row shows no origin line when the contact was saved from an address', () => {
    const screen = row(contact(ChainNameEnum.mainChainName), true);
    expect(screen.queryByTestId(ORIGIN)).toBeNull();
  });

  test('Tests that an open row shows no origin line when the contact is on regtest. ZNS runs on mainnet and testnet only.', () => {
    const screen = row(
      contact(ChainNameEnum.regtestChainName, 'maria.zcash'),
      true,
    );
    expect(screen.queryByTestId(ORIGIN)).toBeNull();
  });
});
