import type { Meta, StoryObj } from '@storybook/react-native';

import Aq1MemoHint from './Aq1MemoHint';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof Aq1MemoHint> = {
  title: 'Send/AQ1 memo hint',
  tags: ['static'],
  component: Aq1MemoHint,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof Aq1MemoHint>;

export const Malformed: Story = { args: { hint: 'malformed' } };
export const ReplyTo: Story = { args: { hint: 'reply-to' } };
