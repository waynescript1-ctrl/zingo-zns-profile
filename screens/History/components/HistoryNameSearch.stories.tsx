import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Meta, StoryObj } from '@storybook/react-native';
import { HistoryNameSearch } from './HistoryNameSearch';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof HistoryNameSearch> = {
  title: 'History/Name search',
  tags: ['static'],
  component: HistoryNameSearch,
  decorators: [
    Story => (
      <View style={styles.frame}>
        <Story />
      </View>
    ),
    withAppContext({ historyNames: true }),
  ],
  args: { query: '', onChangeQuery: () => {} },
};

export default meta;
type Story = StoryObj<typeof HistoryNameSearch>;

export const Empty: Story = {};
export const Typed: Story = { args: { query: 'alice' } };
export const NamesOff: Story = {
  decorators: [withAppContext({ historyNames: false })],
};

const styles = StyleSheet.create({
  frame: { marginVertical: 20 },
});
