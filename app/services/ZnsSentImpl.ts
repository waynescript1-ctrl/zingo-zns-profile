import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOpenWalletId } from '@app/walletBackend/utils/walletStore';
import { queued } from './keyQueue';

/**
 * The ZNS name each sent payment was made to, with the route of its check
 * and the time, by txid, one JSON object per wallet id. No address: the
 * transaction holds it. They leave with the wallet.
 */
export const ZNS_SENT_KEY_PREFIX = 'zns:sent:';

const MAX_RECORDS = 200;
const NAME = /^[a-z0-9]{1,62}$/;
const ROUTES = ['nym', 'clearnet', 'unchecked'] as const;
const TXID = /^[0-9a-f]{64}$/i;

export type ZnsSent = {
  /** The bare name, without .zcash or .zec. */
  name: string;
  /** How the name was checked right before the payment. */
  route: (typeof ROUTES)[number];
  /** When the payment was sent, in ms since the epoch. */
  at: number;
};

type Records = Record<string, ZnsSent>;

const isRecord = (raw: unknown): raw is ZnsSent => {
  if (
    typeof raw !== 'object' ||
    raw === null ||
    !('name' in raw) ||
    !('route' in raw) ||
    !('at' in raw)
  ) {
    return false;
  }
  const { name, route, at } = raw;
  return (
    typeof name === 'string' &&
    NAME.test(name) &&
    ROUTES.some(r => r === route) &&
    typeof at === 'number' &&
    Number.isSafeInteger(at) &&
    at > 0
  );
};

/** The well-formed records in a stored value. */
const recordsIn = (raw: string | null): Records => {
  let stored: unknown;
  try {
    stored = JSON.parse(raw ?? '{}');
  } catch {
    return {};
  }
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) {
    return {};
  }
  const records: Records = {};
  for (const [txid, entry] of Object.entries(stored)) {
    if (TXID.test(txid) && isRecord(entry)) {
      records[txid] = { name: entry.name, route: entry.route, at: entry.at };
    }
  }
  return records;
};

/** Keeps `record` under each txid of a sent payment, dropping the oldest past 200. */
export async function recordZnsSent(
  txids: string[],
  record: ZnsSent,
): Promise<void> {
  const walletId = await readOpenWalletId();
  if (!walletId || !isRecord(record)) {
    return;
  }
  const valid = txids.filter(txid => TXID.test(txid));
  if (!valid.length) {
    return;
  }
  const key = ZNS_SENT_KEY_PREFIX + walletId;
  await queued(key, async () => {
    const records = recordsIn(await AsyncStorage.getItem(key));
    // Only the three fields are written, whatever else the caller passed.
    const fields: ZnsSent = {
      name: record.name,
      route: record.route,
      at: record.at,
    };
    for (const txid of valid) {
      delete records[txid];
      records[txid] = fields;
    }
    const kept = Object.entries(records).slice(-MAX_RECORDS);
    await AsyncStorage.setItem(key, JSON.stringify(Object.fromEntries(kept)));
  });
}

/** The name record of the sent payment `txid` in the loaded wallet. */
export async function readZnsSent(txid: string): Promise<ZnsSent | undefined> {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return undefined;
  }
  const records = recordsIn(
    await AsyncStorage.getItem(ZNS_SENT_KEY_PREFIX + walletId),
  );
  return Object.prototype.hasOwnProperty.call(records, txid)
    ? records[txid]
    : undefined;
}

/** Every well-formed name record of the loaded wallet, by txid. */
export async function readAllZnsSent(): Promise<Record<string, ZnsSent>> {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return {};
  }
  return recordsIn(await AsyncStorage.getItem(ZNS_SENT_KEY_PREFIX + walletId));
}
