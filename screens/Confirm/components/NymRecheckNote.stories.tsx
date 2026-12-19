import type { Meta, StoryObj } from '@storybook/react-native';

import NymRecheckNote from './NymRecheckNote';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof NymRecheckNote> = {
  title: 'Send/Nym recheck note',
  tags: ['static'],
  component: NymRecheckNote,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof NymRecheckNote>;

export const Offer: Story = {
  args: {
    check: { kind: 'idle' },
    alias: 'alice.zcash',
    address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
    onCheck: () => {},
    withAck: true,
    acknowledged: false,
    onAcknowledge: () => {},
  },
};

export const Same: Story = {
  args: { ...Offer.args, check: { kind: 'same' } },
};

export const Differs: Story = {
  args: {
    ...Offer.args,
    check: { kind: 'differs', address: 'u1q8m2rzv0y4kfn7d3xw5hj6s9pl' },
  },
};

export const Failed: Story = {
  args: { ...Offer.args, check: { kind: 'failed' } },
};

export const Missing: Story = {
  args: { ...Offer.args, check: { kind: 'missing' } },
};
