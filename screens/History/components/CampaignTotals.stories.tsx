import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Meta, StoryObj } from '@storybook/react-native';
import { CurrencyNameEnum } from '@app/AppState';
import { defaultAppContextLoaded } from '@app/context';
import { CampaignTotals } from './CampaignTotals';
import type { CampaignTotal } from '@screens/History/campaignTotals';
import { withAppContext } from '../../../.storybook/storyDecorators';

const total = (
  slug: string,
  received: [number, number],
  yours: [number, number] = [0, 0],
): CampaignTotal => ({
  slug,
  received: { count: received[0], zats: received[1] },
  yours: { count: yours[0], zats: yours[1] },
});

const totals = [
  total('baspana-almaty', [12, 4_825_000_000], [1, 50_000_000]),
  total('auyl-mektep', [7, 1_210_000_000]),
  total('qala-baqtary', [3, 375_000_000]),
  total('su-qudyq', [1, 20_000_000]),
  total('kitaphana', [0, 0], [2, 150_000_000]),
  total('zhol-zhondeu', [0, 0], [1, 10_000_000]),
];

const meta: Meta<typeof CampaignTotals> = {
  title: 'History/Campaign totals',
  tags: ['static'],
  component: CampaignTotals,
  decorators: [
    Story => (
      <View style={styles.frame}>
        <Story />
      </View>
    ),
    withAppContext({
      info: {
        ...defaultAppContextLoaded.info,
        currencyName: CurrencyNameEnum.ZEC,
      },
    }),
  ],
  args: { totals, onSelect: () => {}, onClear: () => {} },
};

export default meta;
type Story = StoryObj<typeof CampaignTotals>;

export const Totals: Story = {};
export const Chosen: Story = { args: { campaign: 'baspana-almaty' } };

const styles = StyleSheet.create({
  frame: { marginVertical: 20 },
});
