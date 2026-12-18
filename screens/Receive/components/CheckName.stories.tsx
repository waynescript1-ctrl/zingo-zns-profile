import type { Meta, StoryObj } from '@storybook/react-native';

import CheckName from './CheckName';
import { withAppContext, withRpc } from '../../../.storybook/storyDecorators';
import { json } from '../../../.storybook/storyRpc';

/** The wallet's own address, as the RPC fixture answers for it. */
const OWN = 'u1alice7wq3r9h0m4ld8x2kfz6tq5n0yp3c8vj2s7g4e9ha6r1u5m3k8d2xq9f';

const meta: Meta<typeof CheckName> = {
  title: 'Receive/Check my name',
  tags: ['static'],
  component: CheckName,
  decorators: [
    withAppContext({ zcashMeCheck: true }),
    withRpc({
      checkMyAddressInfo: (_call, address) =>
        json({ is_wallet_address: address === OWN }),
    }),
  ],
};

export default meta;
type Story = StoryObj<typeof CheckName>;

export const Empty: Story = {};
