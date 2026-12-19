import type { Meta, StoryObj } from '@storybook/react-native';

import ZnsFreshNote from './ZnsFreshNote';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof ZnsFreshNote> = {
  title: 'Send/ZNS fresh note',
  tags: ['static'],
  component: ZnsFreshNote,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof ZnsFreshNote>;

export const Fresh: Story = {
  args: {
    check: { kind: 'fresh', name: 'alice' },
    alias: 'alice.zcash',
    withAck: true,
    acknowledged: false,
    onAcknowledge: () => {},
  },
};

export const FreshLookalike: Story = {
  args: {
    ...Fresh.args,
    check: { kind: 'fresh-lookalike', name: 'a1ice', known: 'alice' },
    alias: 'a1ice.zcash',
  },
};

export const AgeUnknown: Story = {
  args: {
    ...Fresh.args,
    check: { kind: 'age-unknown', name: 'alice' },
  },
};
