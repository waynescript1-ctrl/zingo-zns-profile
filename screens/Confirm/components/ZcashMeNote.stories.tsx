import type { Meta, StoryObj } from '@storybook/react-native';

import ZcashMeNote from './ZcashMeNote';
import { withAppContext } from '../../../.storybook/storyDecorators';

const profile = {
  username: 'alice',
  displayName: 'Alice',
  address: 'u1alice',
  addressVerified: true,
  verifiedAt: '2026-11-02T09:14:00+00:00',
  links: [
    { platform: 'X', label: 'alice_zec', url: 'https://x.com/alice_zec' },
    {
      platform: 'GitHub',
      label: 'alice',
      url: 'https://github.com/alice',
    },
  ],
};

const meta: Meta<typeof ZcashMeNote> = {
  title: 'Send/Zcash.me note',
  tags: ['static'],
  component: ZcashMeNote,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof ZcashMeNote>;

export const Verified: Story = {
  args: { check: { kind: 'verified', profile } },
};
export const Unverified: Story = {
  args: {
    check: {
      kind: 'unverified',
      profile: { ...profile, addressVerified: false, links: [] },
    },
  },
};
export const OtherAddress: Story = {
  args: {
    check: { kind: 'other-address', profile },
    address: 'u1zns7xk3p9qd2m4w8v6t0y5r',
    withAck: true,
    acknowledged: false,
    onAcknowledge: () => {},
  },
};
export const Unchecked: Story = {
  args: { check: { kind: 'unchecked', name: 'alice' } },
};
export const VerifiedViaNym: Story = {
  args: { check: { kind: 'verified', profile: { ...profile, via: 'nym' } } },
};
export const MixnetUnreachable: Story = {
  args: { check: { kind: 'unchecked', name: 'alice', mixnet: true } },
};
