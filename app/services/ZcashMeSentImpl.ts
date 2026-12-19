import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOpenWalletId } from '@app/walletBackend/utils/walletStore';
import type { ZcashMeCheck } from '@app/uris/zcashMeProfile';
import { queued } from './keyQueue';

/**
 * What Zcash.me said about the recipient of each sent payment, by txid, one
 * JSON object per wallet id in the app's key-value store. They leave with
 * the wallet.
 */
export const ZCASHME_SENT_KEY_PREFIX = 'zcashme:sent:';

const MAX_RECORDS = 200;
const KINDS = ['verified', 'unverified', 'other-address', 'unchecked'] as const;
const USERNAME = /^[a-z0-9_-]{1,62}$/;

export type SentZcashMe = {
  kind: (typeof KINDS)[number];
  username: string;
};

type Records = Record<string, SentZcashMe>;

/** The record a sent payment keeps of its Zcash.me check, when the check found anything to keep. */
export const sentRecordOf = (check: ZcashMeCheck): SentZcashMe | undefined => {
  switch (check.kind) {
    case 'none':
      return undefined;
    case 'unchecked':
      return { kind: 'unchecked', username: check.name };
    default:
      return { kind: check.kind, username: check.profile.username };
  }
};

const isRecord = (raw: unknown): raw is SentZcashMe => {
  if (typeof raw !== 'object' || raw === null) {
    return false;
  }
  const { kind, username } = raw as Record<string, unknown>;
  return (
    KINDS.some(k => k === kind) &&
    typeof username === 'string' &&
    USERNAME.test(username)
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
    if (isRecord(entry)) {
      records[txid] = { kind: entry.kind, username: entry.username };
    }
  }
  return records;
};

/** Keeps `record` under each txid of a sent payment, dropping the oldest past 200. */
export async function recordSentZcashMe(
  txids: string[],
  record: SentZcashMe,
): Promise<void> {
  const walletId = await readOpenWalletId();
  if (!walletId || !txids.length) {
    return;
  }
  const key = ZCASHME_SENT_KEY_PREFIX + walletId;
  await queued(key, async () => {
    const records = recordsIn(await AsyncStorage.getItem(key));
    // Only the outcome and the username are written, whatever else the caller passed.
    const fields: SentZcashMe = {
      kind: record.kind,
      username: record.username,
    };
    for (const txid of txids) {
      delete records[txid];
      records[txid] = fields;
    }
    const kept = Object.entries(records).slice(-MAX_RECORDS);
    await AsyncStorage.setItem(key, JSON.stringify(Object.fromEntries(kept)));
  });
}

/** The record of the sent payment `txid` in the loaded wallet. */
export async function readSentZcashMe(
  txid: string,
): Promise<SentZcashMe | undefined> {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return undefined;
  }
  const records = recordsIn(
    await AsyncStorage.getItem(ZCASHME_SENT_KEY_PREFIX + walletId),
  );
  return Object.prototype.hasOwnProperty.call(records, txid)
    ? records[txid]
    : undefined;
}

/** The newest record of each Zcash.me username in the loaded wallet. */
export async function readZcashMeByName(): Promise<
  Record<string, SentZcashMe>
> {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return {};
  }
  const records = recordsIn(
    await AsyncStorage.getItem(ZCASHME_SENT_KEY_PREFIX + walletId),
  );
  return Object.fromEntries(
    Object.values(records).map(record => [record.username, record]),
  );
}
