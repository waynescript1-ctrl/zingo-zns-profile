import type { Meta, StoryObj } from '@storybook/react-native';
import AddressWords from './AddressWords';
import { withAppContext } from '../../.storybook/storyDecorators';
import { tAddress, uAddress } from '../../.storybook/storyMocks';

const meta: Meta<typeof AddressWords> = {
  title: 'Receive/Address words',
  tags: ['static'],
  component: AddressWords,
  decorators: [withAppContext()],
  args: { testID: 'words', address: uAddress },
};

export default meta;
type Story = StoryObj<typeof AddressWords>;

export const OwnAddress: Story = {};

export const ContactRow: Story = {
  args: { address: tAddress, alignStart: true },
};
