import type { Meta, StoryObj } from '@storybook/react-native';

import PaymentLeaksNote from './PaymentLeaksNote';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof PaymentLeaksNote> = {
  title: 'Send/Payment leaks note',
  tags: ['static'],
  component: PaymentLeaksNote,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof PaymentLeaksNote>;

export const Transparent: Story = {
  args: { leaks: ['transparent', 'memo-dropped'] },
};

export const Clearnet: Story = {
  args: { leaks: ['name-clearnet', 'profile-clearnet'] },
};

export const All: Story = {
  args: {
    leaks: ['transparent', 'memo-dropped', 'name-clearnet', 'profile-clearnet'],
  },
};
