import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Meta, StoryObj } from '@storybook/react-native';
import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import RecipientField from './RecipientField';
import { withAppContext } from '../../../.storybook/storyDecorators';

const noop = () => {};

const meta: Meta<typeof RecipientField> = {
  title: 'Send/Recipient field',
  tags: ['static'],
  component: RecipientField,
  decorators: [
    Story => (
      <View style={styles.frame}>
        <Story />
      </View>
    ),
    withAppContext(),
  ],
  args: {
    text: '',
    onChangeText: noop,
    onClear: noop,
    valid: 0,
    publicReceiver: false,
    legacyReceiver: false,
    focused: true,
    onFocus: noop,
    onBlur: noop,
    contact: undefined,
    pickedName: '',
    matches: [],
    lookup: { kind: 'none' },
    onPickContact: noop,
    onPickName: noop,
    onOpenBook: noop,
    onScan: noop,
    scanRef: { current: null },
    onSaveContact: noop,
    own: false,
    busy: false,
  },
};

export default meta;
type Story = StoryObj<typeof RecipientField>;

export const Lookalike: Story = {
  args: { text: '\u0430lice.zec', lookup: { kind: 'lookalike' } },
};

export const LooksLikeKnownName: Story = {
  args: {
    text: 'rnaria',
    lookup: { kind: 'confusable', name: 'rnaria', known: 'maria' },
  },
};

export const NameViaNym: Story = {
  args: {
    text: 'zooko.zcash',
    lookup: {
      kind: 'found',
      name: 'zooko.zcash',
      address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      via: 'nym',
    },
  },
};

export const NameNobodyHolds: Story = {
  args: {
    text: 'nobody.zec',
    lookup: { kind: 'missing', name: 'nobody.zec' },
  },
};

export const MixnetUnreachable: Story = {
  args: {
    text: 'zooko.zcash',
    lookup: { kind: 'mixnet', name: 'zooko.zcash' },
  },
};

export const NamePublic: Story = {
  args: {
    text: 'shop.zcash',
    lookup: {
      kind: 'found',
      name: 'shop.zcash',
      address: 't1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU',
    },
  },
};

export const NameFresh: Story = {
  args: {
    text: 'a1ice.zcash',
    lookup: {
      kind: 'found',
      name: 'a1ice.zcash',
      address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      fresh: true,
    },
  },
};

export const NameAgeUnknown: Story = {
  args: {
    text: 'alice.zcash',
    lookup: {
      kind: 'found',
      name: 'alice.zcash',
      address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      ageUnknown: true,
    },
  },
};

export const NameCheckedMinutesAgo: Story = {
  args: {
    text: 'zooko.zcash',
    lookup: {
      kind: 'found',
      name: 'zooko.zcash',
      address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      checkedMinutes: 3,
    },
  },
};

export const PastedAddressOfNamedContact: Story = {
  args: {
    text: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
    valid: 1,
    focused: false,
    contact: new AddressBookFileClass(
      'Maria',
      'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      '#e35f36',
      false,
      ChainNameEnum.mainChainName,
      'ZEC',
      'maria.zec',
    ),
  },
};

const styles = StyleSheet.create({
  frame: { margin: 20 },
});

export const NamePaidSame: Story = {
  args: {
    text: 'alice.zcash',
    lookup: {
      kind: 'found',
      name: 'alice.zcash',
      address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      paid: { kind: 'same', count: 3 },
    },
  },
};

export const NamePaidOther: Story = {
  args: {
    text: 'alice.zcash',
    lookup: {
      kind: 'found',
      name: 'alice.zcash',
      address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      paid: { kind: 'other' },
    },
  },
};

export const NamePaidFirst: Story = {
  args: {
    text: 'alice.zcash',
    lookup: {
      kind: 'found',
      name: 'alice.zcash',
      address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
      paid: { kind: 'never' },
    },
  },
};
