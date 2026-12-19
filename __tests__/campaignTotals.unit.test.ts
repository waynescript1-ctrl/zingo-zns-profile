jest.mock('@app/RPCModule', () => ({ __esModule: true, default: {} }));

import { ValueTransferKindEnum } from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import {
  campaignLines,
  campaignTotals,
  inCampaign,
  zecOf,
} from '@screens/History/campaignTotals';
import type { CampaignTotal } from '@screens/History/campaignTotals';

const { Received, Sent, SendToSelf, MemoToSelf } = ValueTransferKindEnum;

const donation = (slug: string, code = '7KQ2M9XD') => `AQ1|${slug}|${code}|hi`;
const vote = (slug: string) =>
  `AQ1|${slug}|VOTE|P1|7KQ2M9XD|yes|0.7NS9NANXQWWV3HWA`;
const spend = (slug: string) => `AQ1|${slug}|OUT|P3|invoice 42`;

let txid = 0;
const vt = (
  kind: ValueTransferKindEnum,
  memos: string[],
  amount: number,
  status = RPCValueTransfersStatusEnum.confirmed,
): ValueTransferType => {
  txid += 1;
  return {
    txid: `tx${txid}`,
    kind,
    confirmations: 3,
    blockheight: 1,
    time: 1,
    amount,
    status,
    address: 'u1fund',
    memos,
  };
};

const total = (
  slug: string,
  received: [number, number],
  yours: [number, number] = [0, 0],
): CampaignTotal => ({
  slug,
  received: { count: received[0], zats: received[1] },
  yours: { count: yours[0], zats: yours[1] },
});

const cases: Array<[string, ValueTransferType[], CampaignTotal[]]> = [
  [
    'a shop invoice, received or paid, counts in no campaign',
    [
      vt(Received, ['AQ1|dukeni-almaty|E7G2V9F5|#8 300 KZT'], 0.001),
      vt(Sent, ['AQ1|dukeni-almaty|E7G2V9F5|#9 500 KZT'], 0.002),
    ],
    [],
  ],
  [
    'a received donation counts under its campaign',
    [vt(Received, [donation('baspana-almaty')], 0.5)],
    [total('baspana-almaty', [1, 50_000_000])],
  ],
  [
    'two received donations to one campaign add up',
    [
      vt(Received, [donation('baspana-almaty')], 0.5),
      vt(Received, [donation('baspana-almaty', '05VA0QHP')], 1.25),
    ],
    [total('baspana-almaty', [2, 175_000_000])],
  ],
  [
    'a sent donation counts as your donation',
    [vt(Sent, [donation('auyl-mektep')], 0.2)],
    [total('auyl-mektep', [0, 0], [1, 20_000_000])],
  ],
  [
    'a received and a sent donation to one campaign stay apart',
    [
      vt(Received, [donation('auyl-mektep')], 1),
      vt(Sent, [donation('auyl-mektep')], 0.3),
    ],
    [total('auyl-mektep', [1, 100_000_000], [1, 30_000_000])],
  ],
  [
    'a transfer with donations to two campaigns counts once under the first',
    [
      vt(
        Received,
        [donation('baspana-almaty'), donation('auyl-mektep', '05VA0QHP')],
        2,
      ),
    ],
    [total('baspana-almaty', [1, 200_000_000])],
  ],
  [
    'a received spend before a donation leaves the campaign to the donation',
    [vt(Received, [spend('baspana-almaty'), donation('auyl-mektep')], 1)],
    [total('auyl-mektep', [1, 100_000_000])],
  ],
  [
    'a vote before a donation gives the campaign of the vote',
    [vt(Received, [vote('baspana-almaty'), donation('auyl-mektep')], 1)],
    [total('baspana-almaty', [1, 100_000_000])],
  ],
  [
    'a plain memo before a donation leaves the campaign to the donation',
    [vt(Received, ['thanks', donation('auyl-mektep')], 1)],
    [total('auyl-mektep', [1, 100_000_000])],
  ],
  ['a received vote alone counts nowhere', [vt(Received, [vote('a1')], 1)], []],
  ['a sent vote alone counts nowhere', [vt(Sent, [vote('a1')], 0.0001)], []],
  [
    'a sent spend before a donation counts nowhere',
    [vt(Sent, [spend('a1'), donation('b2')], 1)],
    [],
  ],
  ['a received spend counts nowhere', [vt(Received, [spend('a1')], 1)], []],
  [
    'a donation to the wallet itself counts nowhere',
    [vt(SendToSelf, [donation('a1')], 1), vt(MemoToSelf, [donation('a1')], 0)],
    [],
  ],
  [
    'a failed donation counts nowhere',
    [
      vt(Received, [donation('a1')], 1, RPCValueTransfersStatusEnum.failed),
      vt(Sent, [donation('a1')], 1, RPCValueTransfersStatusEnum.failed),
    ],
    [],
  ],
  [
    'amounts add up in zatoshis',
    [vt(Received, [donation('a1')], 0.1), vt(Received, [donation('a1')], 0.2)],
    [total('a1', [2, 30_000_000])],
  ],
  [
    'campaigns sort by the amount received, then by your donations, then by slug',
    [
      vt(Sent, [donation('yours-big')], 5),
      vt(Sent, [donation('yours-small')], 1),
      vt(Received, [donation('small')], 1),
      vt(Received, [donation('big')], 3),
      vt(Received, [donation('tie-b')], 1),
      vt(Received, [donation('tie-a')], 1),
    ],
    [
      total('big', [1, 300_000_000]),
      total('small', [1, 100_000_000]),
      total('tie-a', [1, 100_000_000]),
      total('tie-b', [1, 100_000_000]),
      total('yours-big', [0, 0], [1, 500_000_000]),
      total('yours-small', [0, 0], [1, 100_000_000]),
    ],
  ],
];

test.each(cases)(
  'Tests that %s when the campaign totals are counted.',
  (_case, transfers, expected) => {
    expect(campaignTotals(transfers)).toEqual(expected);
  },
);

test('Tests that the lines hold the first five campaigns and the count of the rest when there are seven.', () => {
  const totals = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(slug =>
    total(slug, [1, 1]),
  );
  const { lines, more } = campaignLines(totals);
  expect(lines.map(line => line.slug)).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(more).toBe(2);
  expect(campaignLines(totals.slice(0, 5)).more).toBe(0);
});

test('Tests that a transfer is in the campaign of its AQ1 tag when the list is narrowed. A vote and a spend count too.', () => {
  expect(inCampaign(vt(Received, [vote('a1'), donation('b2')], 1), 'a1')).toBe(
    true,
  );
  expect(inCampaign(vt(Sent, [spend('a1')], 1), 'a1')).toBe(true);
  expect(inCampaign(vt(Received, [donation('b2')], 1), 'a1')).toBe(false);
  expect(inCampaign(vt(Received, ['a1'], 1), 'a1')).toBe(false);
});

test('Tests that a transfer without memos counts nowhere when the wallet backend leaves the memos out', () => {
  const bare = { ...vt(Received, [], 1), memos: undefined };
  expect(campaignTotals([bare])).toEqual([]);
});

test('Tests that a tally reads as ZEC when the block shows its amount', () => {
  expect(zecOf({ count: 2, zats: 175_000_000 })).toBe(1.75);
});
