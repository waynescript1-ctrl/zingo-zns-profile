import type { Meta, StoryObj } from '@storybook/react-native';

import QrLabelNote from './QrLabelNote';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof QrLabelNote> = {
  title: 'Send/QR label check',
  tags: ['static'],
  component: QrLabelNote,
  decorators: [withAppContext()],
  args: {
    onCheck: () => {},
    acknowledged: false,
    onAcknowledge: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof QrLabelNote>;

export const Match: Story = {
  args: { check: { kind: 'match', alias: 'alice.zec' } },
};

export const Mismatch: Story = {
  args: { check: { kind: 'mismatch', alias: 'alice.zec' } },
};

export const Unreachable: Story = {
  args: { check: { kind: 'unreachable', alias: 'alice.zec' } },
};

export const Unchecked: Story = {
  args: { check: { kind: 'unchecked', alias: 'alice.zec' } },
};
