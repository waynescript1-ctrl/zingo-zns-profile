import type { Meta, StoryObj } from '@storybook/react-native';
import {
  ChainNameEnum,
  ValueTransferKindEnum,
  remoteServer,
} from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import { rememberHistoryName } from '@app/uris/reverseZns';
import ValueTransferLine from './ValueTransferLine';
import {
  withAppContext,
  withNavigation,
} from '../../../.storybook/storyDecorators';
import { mockInfo } from '../../../.storybook/storyMocks';

const PLAIN = 'u1p1ain8k2q7m4x9d3r6t0w5y8n8c2v7q4z9f3h6j0l5p8s3g4a7e2u9q3';
const NAMED = 'u1zn5qe8k2q7m4x9d3r6t0w5y8n8c2v7q4z9f3h6j0l5p8s3g4a7e2u9q3';
const NAMED_NYM = 'u1nym7qe8k2q7m4x9d3r6t0w5y8n8c2v7q4z9f3h6j0l5p8s3g4a7e2u9q';

rememberHistoryName(ChainNameEnum.mainChainName, NAMED, {
  kind: 'named',
  name: 'alice',
});
rememberHistoryName(ChainNameEnum.mainChainName, NAMED_NYM, {
  kind: 'named',
  name: 'alice',
  via: 'nym',
});

const sent = (address: string): ValueTransferType => ({
  kind: ValueTransferKindEnum.Sent,
  fee: 0.0001,
  confirmations: 14,
  status: RPCValueTransfersStatusEnum.confirmed,
  txid: `txid-${address.slice(0, 8)}`,
  time: 1765980000,
  address,
  amount: 0.25,
  memos: [],
  blockheight: 3_150_000,
});

const meta: Meta<typeof ValueTransferLine> = {
  title: 'History/Value transfer line',
  tags: ['static'],
  component: ValueTransferLine,
  decorators: [
    withAppContext({
      info: mockInfo,
      server: remoteServer(
        'https://zec.rocks:443',
        ChainNameEnum.mainChainName,
      ),
      historyNames: true,
    }),
    withNavigation,
  ],
  args: {
    index: 0,
    hairline: false,
    setValueTransferDetailModalShow: () => {},
    registerSwipeable: () => {},
    closeAllSwipeables: () => {},
    closeOtherSwipeables: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof ValueTransferLine>;

export const SentToAddress: Story = { args: { vt: sent(PLAIN) } };

export const SentToZnsName: Story = { args: { vt: sent(NAMED) } };

export const SentToZnsNameViaNym: Story = { args: { vt: sent(NAMED_NYM) } };

export const SentToZnsNameMatched: Story = {
  args: { vt: sent(NAMED), nameQuery: 'lic' },
};
