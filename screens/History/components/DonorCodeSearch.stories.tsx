import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Meta, StoryObj } from '@storybook/react-native';
import { DonorCodeSearch } from './DonorCodeSearch';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof DonorCodeSearch> = {
  title: 'History/Donor code search',
  tags: ['static'],
  component: DonorCodeSearch,
  decorators: [
    Story => (
      <View style={styles.frame}>
        <Story />
      </View>
    ),
    withAppContext(),
  ],
  args: { query: '', onChangeQuery: () => {} },
};

export default meta;
type Story = StoryObj<typeof DonorCodeSearch>;

export const Empty: Story = {};
export const Receipt: Story = { args: { query: '7KQ2-M9XD-F' } };
export const Mismatch: Story = { args: { query: '7KQ2-M9XD-Z' } };

const styles = StyleSheet.create({
  frame: { marginVertical: 20 },
});
