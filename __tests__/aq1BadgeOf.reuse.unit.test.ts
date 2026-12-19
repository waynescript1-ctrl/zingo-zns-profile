jest.mock('@app/RPCModule', () => ({ __esModule: true, default: {} }));

import { ValueTransferKindEnum } from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import * as aq1Memo from '@app/utils/aq1Memo';
import { aq1BadgeOf } from '@screens/History/historyRowText';
import { campaignTotals } from '@screens/History/campaignTotals';
import { tagMatchesDonorQuery } from '@app/utils/donorCodeSearch';

const vt = (
  txid: string,
  kind: ValueTransferKindEnum,
  memos: string[],
): ValueTransferType => ({
  txid,
  kind,
  confirmations: 3,
  blockheight: 1,
  time: 1,
  amount: 1,
  status: RPCValueTransfersStatusEnum.confirmed,
  address: 'u1fund',
  memos,
});

afterEach(() => jest.restoreAllMocks());

test('Tests that the AQ1 tag of a transfer is read once when the donor field and the campaign block read it again on every keystroke.', () => {
  const transfers = [
    vt('a', ValueTransferKindEnum.Received, ['AQ1|baspana|7KQ2M9XD|hi']),
    vt('b', ValueTransferKindEnum.Sent, ['AQ1|auyl|05VA0QHP|hi']),
    vt('c', ValueTransferKindEnum.Received, ['thanks']),
  ];
  const tagFor = jest.spyOn(aq1Memo, 'aq1TagFor');
  const parse = jest.spyOn(aq1Memo, 'parseAq1Memo');
  for (const query of ['', '7', '7K', '7KQ', '7KQ2']) {
    const kept = transfers.filter(t =>
      tagMatchesDonorQuery(aq1BadgeOf(t), query),
    );
    campaignTotals(kept);
  }
  expect(tagFor).toHaveBeenCalledTimes(transfers.length);
  expect(parse.mock.calls.length).toBeLessThanOrEqual(transfers.length);
});

test('Tests that a transfer read again with other memos gets the tag of its new memos.', () => {
  const first = vt('a', ValueTransferKindEnum.Received, [
    'AQ1|baspana|7KQ2M9XD|hi',
  ]);
  expect(aq1BadgeOf(first)).toMatchObject({
    kind: 'donation',
    slug: 'baspana',
  });
  const again = { ...first, memos: ['AQ1|auyl|7KQ2M9XD|hi'] };
  expect(aq1BadgeOf(again)).toMatchObject({ kind: 'donation', slug: 'auyl' });
});
