import type { Meta, StoryObj } from '@storybook/react-native';

import ZnsPinNote from './ZnsPinNote';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof ZnsPinNote> = {
  title: 'Send/ZNS pin note',
  tags: ['static'],
  component: ZnsPinNote,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof ZnsPinNote>;

export const Changed: Story = {
  args: {
    check: { kind: 'changed', name: 'alice' },
    alias: 'alice.zcash',
    onForget: () => {},
    acknowledged: false,
    onAcknowledge: () => {},
  },
};

export const Acknowledged: Story = {
  args: { ...Changed.args, acknowledged: true },
};
