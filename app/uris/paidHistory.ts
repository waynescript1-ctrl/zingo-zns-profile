import { ValueTransferKindEnum } from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import type { ZnsSent } from '@app/services/ZnsSentImpl';

/** How this wallet paid a name before, read from local records and History only. */
export type PaidHistory =
  { kind: 'never' } | { kind: 'same'; count: number } | { kind: 'other' };

/** The past payments to the bare `name`, grouped by the payment that recorded them, compared with `address`. */
export const paidHistory = (
  name: string,
  address: string,
  records: Record<string, ZnsSent>,
  transfers: ValueTransferType[],
): PaidHistory => {
  const payments = new Set<number>();
  let elsewhere = false;
  for (const vt of transfers) {
    const record = Object.prototype.hasOwnProperty.call(records, vt.txid)
      ? records[vt.txid]
      : undefined;
    if (
      vt.kind !== ValueTransferKindEnum.Sent ||
      !record ||
      record.name !== name ||
      !vt.address
    ) {
      continue;
    }
    payments.add(record.at);
    if (vt.address !== address) {
      elsewhere = true;
    }
  }
  return elsewhere
    ? { kind: 'other' }
    : payments.size > 0
      ? { kind: 'same', count: payments.size }
      : { kind: 'never' };
};
