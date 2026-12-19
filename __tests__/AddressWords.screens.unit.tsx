import 'react-native';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';

import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import {
  AddressBookFileClass,
  ChainNameEnum,
  LanguageEnum,
  Route,
} from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import type { HomeTabScreenProps } from '@app/types';
import en from '@app/translations/en.json';
import ru from '@app/translations/ru.json';
import { addressWords } from '@app/uris/addressWords';
import Receive from '@screens/Receive';
import AddressCard from '@screens/Receive/components/AddressCard';
import ContactRow from '@screens/AddressBook/components/ContactRow';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const UA = 'u1l9f0l4348negsncgr9pxd9d3qgm4yca9pj3ecx0zvh4hkje8vd0zjq2y8xj4nq3';

/** Translates `addresswords.*` keys from `catalog` and returns other keys as they are. */
const translateFrom =
  (catalog: typeof en) =>
  (key: string): TranslateType =>
    key === 'addresswords.label'
      ? catalog.addresswords.label
      : key === 'addresswords.note'
        ? catalog.addresswords.note
        : key;

const noop = () => {};

const withApp = (
  node: React.ReactElement,
  language: LanguageEnum,
  catalog: typeof en,
) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        addresses: mockAddresses,
        defaultUnifiedAddress: mockAddresses[0].address,
        info: mockInfo,
        totalBalance: mockTotalBalance,
        language,
        translate: translateFrom(catalog),
      }}
    >
      {node}
    </ContextAppLoadedProvider>,
  );

const contactRow = (open: boolean, language = LanguageEnum.en) =>
  withApp(
    <ContactRow
      contact={
        new AddressBookFileClass(
          'Alice',
          UA,
          '#e35f36',
          false,
          ChainNameEnum.mainChainName,
          'ZEC',
        )
      }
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
    />,
    language,
    language === LanguageEnum.ru ? ru : en,
  );

describe('Address words on Receive', () => {
  test('Tests that the own address card shows the four words of its address and the note when it renders in English.', () => {
    const address = mockAddresses[0];
    const view = withApp(
      <AddressCard
        address={address}
        tag=""
        pinned={false}
        onTogglePin={noop}
        onCopy={noop}
        onVerify={noop}
        onAddTag={noop}
      />,
      LanguageEnum.en,
      en,
    );
    const words = addressWords(address.address, 'en').join(' · ');
    expect(view.getByTestId('receive.words.words').props.children).toBe(
      `Check by voice: ${words}`,
    );
    expect(view.getByTestId('receive.words.note').props.children).toBe(
      en.addresswords.note,
    );
  });

  test('Tests that the Receive screen shows the words of the address it opens on when it mounts.', () => {
    const view = withApp(
      <Receive
        {...({
          navigation: mockNavigation,
          route: { key: 'Key-1', name: Route.Receive, params: undefined },
        } as HomeTabScreenProps<'Receive'>)}
      />,
      LanguageEnum.en,
      en,
    );
    act(() => {
      fireEvent(view.getByTestId('receive.title'), 'layout', {
        nativeEvent: { layout: { height: 800 } },
      });
    });
    expect(view.getByTestId('receive.words.words').props.children).toMatch(
      /^Check by voice: [a-z]+ · [a-z]+ · [a-z]+ · [a-z]+$/,
    );
  });
});

describe('Address words in the address book', () => {
  test('Tests that an open contact row shows the four words of the contact address when the row unfolds.', () => {
    const view = contactRow(true);
    expect(
      view.getByTestId(`addressbook.row.${UA}.words.words`).props.children,
    ).toBe('Check by voice: thunder · chess · ocean · galaxy');
  });

  test('Tests that a closed contact row hides the words when the row is folded.', () => {
    const view = contactRow(false);
    expect(view.queryByTestId(`addressbook.row.${UA}.words`)).toBeNull();
  });

  test('Tests that the row shows the Russian words and copy when the app runs in Russian.', () => {
    const view = contactRow(true, LanguageEnum.ru);
    expect(
      view.getByTestId(`addressbook.row.${UA}.words.words`).props.children,
    ).toBe('Проверка голосом: тюльпан · вода · носок · карась');
  });
});
