import type { Meta, StoryObj } from '@storybook/react-native';
import {
  ChainNameEnum,
  GlobalConst,
  Route,
  ValueTransferKindEnum,
  remoteServer,
} from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import ValueTransferDetail from './ValueTransferDetail';
import {
  screenProps,
  withAppContext,
  withBottomSheet,
  withNavigation,
} from '../../.storybook/storyDecorators';
import { mockInfo } from '../../.storybook/storyMocks';
import { rememberHistoryName } from '@app/uris/reverseZns';

const vt = (kind: ValueTransferKindEnum, memo: string): ValueTransferType => ({
  kind,
  fee: kind === ValueTransferKindEnum.Sent ? 0.0001 : undefined,
  confirmations: 14,
  status: RPCValueTransfersStatusEnum.confirmed,
  txid: '5f2c9a71e0b84d36a1c7e9f04b2d8c61a3e5f7091b2c4d6e8f0a1b3c5d7e9f02',
  time: 1765980000,
  address: 'u1baspana8k2q7m4x9d3r6t0w5y1n8c2v7b4z9f3h6j0l5p8s1g4a7e2u9q3',
  amount: 0.25,
  memos: [memo],
  blockheight: 3_150_000,
});

const opened = (transfer: ValueTransferType) =>
  screenProps(Route.ValueTransferDetail, {
    index: 0,
    vt: transfer,
    valueTransfersSliced: [transfer],
    totalLength: 1,
  });

const meta: Meta<typeof ValueTransferDetail> = {
  title: 'LoadedApp/ValueTransferDetail',
  component: ValueTransferDetail,
  decorators: [
    withAppContext({ info: mockInfo }),
    withNavigation,
    withBottomSheet,
  ],
};

export default meta;
type Story = StoryObj<typeof ValueTransferDetail>;

export const ReceivedDonation: Story = {
  tags: ['static'],
  args: opened(
    vt(
      ValueTransferKindEnum.Received,
      'AQ1|baspana-almaty|7KQ2M9XD|for the roof',
    ),
  ),
};

export const ReplyToHidden: Story = {
  tags: ['static'],
  args: opened(
    vt(
      ValueTransferKindEnum.Received,
      `thanks${GlobalConst.replyTo}u1reply8k2q7m4x9d\u202e3r6t0w5y\u200b1n8c2v7b4z9f`,
    ),
  ),
};

export const SentAnchor: Story = {
  tags: ['static'],
  args: opened(
    vt(
      ValueTransferKindEnum.Sent,
      'AQ1|baspana-almaty|PROP|P3|a9f0e1013ac98a63753985af0426e287523b4459f2c80cacdfcfdebf7a6ed2c4',
    ),
  ),
};

const NAMED = 'u1zn5qe8k2q7m4x9d3r6t0w5y8n8c2v7q4z9f3h6j0l5p8s3g4a7e2u9q3';
const NAMED_NYM = 'u1nym7qe8k2q7m4x9d3r6t0w5y8n8c2v7q4z9f3h6j0l5p8s3g4a7e2u9q';
const mainnet = remoteServer(
  'https://zec.rocks:443',
  ChainNameEnum.mainChainName,
);
rememberHistoryName(ChainNameEnum.mainChainName, NAMED, {
  kind: 'named',
  name: 'alice',
});
rememberHistoryName(ChainNameEnum.mainChainName, NAMED_NYM, {
  kind: 'named',
  name: 'alice',
  via: 'nym',
});

const sentTo = (address: string) =>
  opened({ ...vt(ValueTransferKindEnum.Sent, 'thanks'), address });

export const SentToZnsName: Story = {
  tags: ['static'],
  decorators: [
    withAppContext({ info: mockInfo, server: mainnet, historyNames: true }),
  ],
  args: sentTo(NAMED),
};

export const SentToZnsNameViaNym: Story = {
  tags: ['static'],
  decorators: [
    withAppContext({ info: mockInfo, server: mainnet, historyNames: true }),
  ],
  args: sentTo(NAMED_NYM),
};
