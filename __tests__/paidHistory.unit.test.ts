import { ValueTransferKindEnum } from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import type { ZnsSent } from '@app/services/ZnsSentImpl';
import { paidHistory } from '@app/uris/paidHistory';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';

const PAID = 'u1paid';
const A = 'a'.repeat(64);
const B = 'b'.repeat(64);
const C = 'c'.repeat(64);

const vt = (
  txid: string,
  address: string | undefined,
  kind = ValueTransferKindEnum.Sent,
): ValueTransferType => ({ ...mockValueTransfers[0], kind, txid, address });

const record = (name: string, at: number): ZnsSent => ({
  name,
  route: 'clearnet',
  at,
});

describe('paidHistory', () => {
  test('Tests that each payment counts once when its txids share one record time', () => {
    expect(
      paidHistory(
        'maria',
        PAID,
        {
          [A]: record('maria', 1),
          [B]: record('maria', 1),
          [C]: record('maria', 2),
        },
        [vt(A, PAID), vt(B, PAID), vt(C, PAID)],
      ),
    ).toEqual({ kind: 'same', count: 2 });
  });

  test('Tests that one past payment to another address gives other when the rest went to the found one', () => {
    expect(
      paidHistory(
        'maria',
        PAID,
        { [A]: record('maria', 1), [B]: record('maria', 2) },
        [vt(A, PAID), vt(B, 'u1elsewhere')],
      ),
    ).toEqual({ kind: 'other' });
  });

  test('Tests that payments to another name, received transfers and records with no History row are left out', () => {
    expect(
      paidHistory(
        'maria',
        PAID,
        {
          [A]: record('pepe', 1),
          [B]: record('maria', 2),
          [C]: record('maria', 3),
        },
        [
          vt(A, 'u1elsewhere'),
          vt(B, 'u1elsewhere', ValueTransferKindEnum.Received),
        ],
      ),
    ).toEqual({ kind: 'never' });
  });

  test('Tests that a record named after an object key such as toString is not read as a payment', () => {
    expect(paidHistory('maria', PAID, {}, [vt('toString', PAID)])).toEqual({
      kind: 'never',
    });
  });
});
