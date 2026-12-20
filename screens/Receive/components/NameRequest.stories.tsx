import type { Meta, StoryObj } from '@storybook/react-native';

import NameRequest from './NameRequest';
import { withAppContext } from '../../../.storybook/storyDecorators';
import { uAddress } from '../../../.storybook/storyMocks';

const meta: Meta<typeof NameRequest> = {
  title: 'Receive/Request with my name',
  tags: ['static'],
  component: NameRequest,
  decorators: [withAppContext()],
  args: { address: uAddress, alias: 'alice.zcash' },
};

export default meta;
type Story = StoryObj<typeof NameRequest>;

export const OwnName: Story = {};

export const WithShare: Story = {
  args: { shareUri: `zcash:${uAddress}?label=alice.zcash` },
};
