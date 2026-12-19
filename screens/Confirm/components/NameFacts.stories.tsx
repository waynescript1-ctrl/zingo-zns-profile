import type { Meta, StoryObj } from '@storybook/react-native';

import NameFacts from './NameFacts';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof NameFacts> = {
  title: 'Send/Name facts',
  tags: ['static'],
  component: NameFacts,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof NameFacts>;

export const PublicAddress: Story = {
  args: { alias: 'shop.zcash', publicAddress: true },
};

export const CheckedMinutesAgo: Story = {
  args: { alias: 'alice.zcash', publicAddress: false, checkedMinutes: 3 },
};

export const Both: Story = {
  args: { alias: 'shop.zcash', publicAddress: true, checkedMinutes: 4 },
};
