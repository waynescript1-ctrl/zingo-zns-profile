jest.mock('@app/RPCModule', () => ({ __esModule: true, default: {} }));

import { ValueTransferKindEnum } from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import {
  aq1BadgeOf,
  aq1Words,
  transferRowText,
} from '@screens/History/historyRowText';

const DONATION = 'AQ1|baspana-almaty|7KQ2M9XD|hi';
const SPEND = 'AQ1|baspana-almaty|OUT|P3|invoice 42';
const ANCHOR = `AQ1|baspana-almaty|PROP|P3|${'ab'.repeat(32)}`;

const vt = (
  kind: ValueTransferKindEnum,
  memos: string[],
): ValueTransferType => ({
  txid: 'a'.repeat(64),
  kind,
  confirmations: 3,
  blockheight: 1,
  time: 1,
  amount: 1.5,
  status: RPCValueTransfersStatusEnum.confirmed,
  address: 'u1abc',
  memos,
});

const t = (key: string) => key;
const lineOf = (v: ValueTransferType) =>
  transferRowText({ vt: v, when: 'Oct 16', currency: 'ZEC', usd: '', t }).line;

test('Tests that a received donation names the entry and the campaign before the date', () => {
  expect(lineOf(vt(ValueTransferKindEnum.Received, [DONATION]))).toBe(
    'history.aq1-donation · baspana-almaty · Oct 16',
  );
});

test('Tests that a sent spend names the entry and the campaign in place of Sent', () => {
  expect(lineOf(vt(ValueTransferKindEnum.Sent, [SPEND]))).toBe(
    'history.aq1-spend · baspana-almaty · Oct 16',
  );
});

test('Tests that a sent donation names the own donation in place of Sent', () => {
  expect(lineOf(vt(ValueTransferKindEnum.Sent, [DONATION]))).toBe(
    'history.aq1-own-donation · baspana-almaty · Oct 16',
  );
});

test('Tests that a received spend keeps its plain line. The fund counts a spend only when it leaves.', () => {
  expect(lineOf(vt(ValueTransferKindEnum.Received, [SPEND]))).toBe('Oct 16');
});

test('Tests that a transfer within the wallet gets the anchor entry when its memo is an anchor. The fund sends its anchors to its own address.', () => {
  for (const kind of [
    ValueTransferKindEnum.MemoToSelf,
    ValueTransferKindEnum.SendToSelf,
  ]) {
    expect(aq1BadgeOf(vt(kind, [ANCHOR]))).toEqual({
      kind: 'anchor',
      slug: 'baspana-almaty',
      proposal: 3,
    });
    expect(lineOf(vt(kind, [ANCHOR]))).toBe(
      'history.aq1-anchor · baspana-almaty · Oct 16',
    );
  }
});

test('Tests that a transfer within the wallet gets no AQ1 entry when its memo is a donation. The fund counts donations only when they arrive.', () => {
  for (const kind of [
    ValueTransferKindEnum.MemoToSelf,
    ValueTransferKindEnum.SendToSelf,
  ]) {
    expect(aq1BadgeOf(vt(kind, [DONATION]))).toEqual({ kind: 'none' });
  }
});

test('Tests that a shielding gets no AQ1 entry, whatever its memo', () => {
  expect(
    aq1BadgeOf(vt(ValueTransferKindEnum.Shield, [DONATION, SPEND, ANCHOR])),
  ).toEqual({ kind: 'none' });
});

test('Tests that the badge words give the donor code of a donation and the proposal of a spend', () => {
  expect(
    aq1Words({ kind: 'donation', slug: 'baspana-almaty', code: '7KQ2M9XD' }),
  ).toBe('baspana-almaty · 7KQ2M9XD');
  expect(aq1Words({ kind: 'spend', slug: 'baspana-almaty', proposal: 3 })).toBe(
    'baspana-almaty · P3',
  );
  expect(aq1Words({ kind: 'spend', slug: 'baspana-almaty' })).toBe(
    'baspana-almaty',
  );
});

test('Tests that a shop invoice names the invoice, never a donation, when it is sent or received. The detail words give the order, the tenge amount, the shop and the invoice code.', () => {
  const invoice = 'AQ1|dukeni-almaty|E7G2V9F5|#8 300 KZT';
  expect(lineOf(vt(ValueTransferKindEnum.Sent, [invoice]))).toBe(
    'history.aq1-own-invoice · dukeni-almaty · Oct 16',
  );
  expect(lineOf(vt(ValueTransferKindEnum.Received, [invoice]))).toBe(
    'history.aq1-invoice · dukeni-almaty · Oct 16',
  );
  const badge = aq1BadgeOf(vt(ValueTransferKindEnum.Sent, [invoice]));
  expect(badge.kind !== 'none' && aq1Words(badge)).toBe(
    '#8 · 300 ₸ · dukeni-almaty · E7G2V9F5',
  );
});
