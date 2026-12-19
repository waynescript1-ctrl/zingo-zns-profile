import type { Meta, StoryObj } from '@storybook/react-native';

import RegistryNetwork from './RegistryNetwork';
import { ChainNameEnum } from '@app/AppState';
import { withAppContext } from '../../../.storybook/storyDecorators';

const meta: Meta<typeof RegistryNetwork> = {
  title: 'Settings/ZNS registry network',
  tags: ['static'],
  component: RegistryNetwork,
  decorators: [withAppContext()],
};

export default meta;
type Story = StoryObj<typeof RegistryNetwork>;

export const Mainnet: Story = { args: { chain: ChainNameEnum.mainChainName } };

export const Testnet: Story = { args: { chain: ChainNameEnum.testChainName } };
