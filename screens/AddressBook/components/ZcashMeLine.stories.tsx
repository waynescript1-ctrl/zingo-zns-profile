import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Meta, StoryObj } from '@storybook/react-native';
import ContactRow from './ContactRow';
import ZcashMeLine from './ZcashMeLine';
import { withAppContext } from '../../../.storybook/storyDecorators';
import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import type { ContactZcashMe } from '@app/uris/contactZcashMe';

type Known = Exclude<ContactZcashMe, { kind: 'no-name' }>;

const rows: Array<{ label: string; color: string; status: Known }> = [
  {
    label: 'Alice',
    color: '#e35f36',
    status: { kind: 'verified', username: 'alice', when: 'now' },
  },
  {
    label: 'Bob',
    color: '#8FB4E6',
    status: { kind: 'other-address', username: 'bob', when: 'payment' },
  },
  {
    label: 'Carol',
    color: '#6CC08B',
    status: { kind: 'unverified', username: 'carol', when: 'payment' },
  },
  {
    label: 'Dana',
    color: '#C79BE6',
    status: { kind: 'unchecked', username: 'dana', when: 'never' },
  },
];

const noop = () => {};

const Book = () => (
  <View style={styles.list}>
    {rows.map(({ label, color, status }, index) => {
      const address = `u1${status.username}7wq3r9h0m4ld8x2kfz6tq5n0yp3c8vj2s7g4e9ha6r1`;
      return (
        <ContactRow
          key={address}
          contact={
            new AddressBookFileClass(
              label,
              address,
              color,
              false,
              ChainNameEnum.mainChainName,
              'ZEC',
              `${status.username}.zcash`,
            )
          }
          first={index === 0}
          open={false}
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
          zcashMe={
            <ZcashMeLine
              testID={`addressbook.row.${address}.zcashme`}
              status={status}
              onCheck={noop}
              busy={false}
            />
          }
          onDelete={noop}
          onLeft={noop}
        />
      );
    })}
  </View>
);

const meta: Meta<typeof Book> = {
  title: 'AddressBook/Zcash.me line',
  tags: ['static'],
  component: Book,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof Book>;

export const Contacts: Story = {};

const styles = StyleSheet.create({
  list: {
    margin: 22,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#05234C',
    backgroundColor: '#05101E',
    overflow: 'hidden',
  },
});
