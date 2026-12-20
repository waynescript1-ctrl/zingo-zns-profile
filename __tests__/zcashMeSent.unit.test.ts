const mockWalletId = jest.fn(async () => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  readSentZcashMe,
  recordSentZcashMe,
  sentRecordOf,
} from '@app/services/ZcashMeSentImpl';

const storage = AsyncStorage as unknown as Record<string, jest.Mock>;
const disk = new Map<string, string>();
const profile = {
  username: 'alice',
  address: 'u1pay',
  addressVerified: true,
  links: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  disk.clear();
  mockWalletId.mockResolvedValue('w1');
  storage.getItem.mockImplementation(async (k: string) => disk.get(k) ?? null);
  storage.setItem.mockImplementation(async (k: string, v: string) => {
    disk.set(k, v);
  });
});

describe('sentRecordOf', () => {
  test('Tests that a payment keeps the outcome and the username of its Zcash.me check', () => {
    expect(sentRecordOf({ kind: 'verified', profile })).toEqual({
      kind: 'verified',
      username: 'alice',
    });
    expect(sentRecordOf({ kind: 'other-address', profile })).toEqual({
      kind: 'other-address',
      username: 'alice',
    });
    expect(sentRecordOf({ kind: 'unchecked', name: 'alice' })).toEqual({
      kind: 'unchecked',
      username: 'alice',
    });
  });

  test('Tests that a payment keeps nothing when Zcash.me had no profile', () => {
    expect(sentRecordOf({ kind: 'none' })).toBeUndefined();
  });
});

describe('Zcash.me sent records', () => {
  test('Tests that each txid of a sent payment reads back its record', async () => {
    const record = { kind: 'verified' as const, username: 'alice' };
    await recordSentZcashMe(['tx1', 'tx2'], record);
    await expect(readSentZcashMe('tx1')).resolves.toEqual(record);
    await expect(readSentZcashMe('tx2')).resolves.toEqual(record);
    await expect(readSentZcashMe('tx3')).resolves.toBeUndefined();
    expect(disk.get('zcashme:sent:w1')).not.toContain('u1pay');
  });

  test('Tests that the store keeps the newest 200 records', async () => {
    for (let n = 0; n < 205; n += 1) {
      await recordSentZcashMe([`tx${n}`], {
        kind: 'unverified',
        username: 'alice',
      });
    }
    await expect(readSentZcashMe('tx4')).resolves.toBeUndefined();
    await expect(readSentZcashMe('tx5')).resolves.toBeDefined();
    await expect(readSentZcashMe('tx204')).resolves.toBeDefined();
  });

  test('Tests that each wallet reads only its own records', async () => {
    await recordSentZcashMe(['tx1'], { kind: 'verified', username: 'alice' });
    mockWalletId.mockResolvedValue('w2');
    await expect(readSentZcashMe('tx1')).resolves.toBeUndefined();
  });

  test('Tests that a damaged stored value or entry reads as no record', async () => {
    for (const raw of [
      '{bad',
      '[1]',
      '{"tx1":{"kind":"verified","username":"A/B"}}',
      '{"tx1":{"kind":"hacked","username":"alice"}}',
      '{"tx1":null}',
      '{"tx1":"verified"}',
      'null',
    ]) {
      disk.set('zcashme:sent:w1', raw);
      await expect(readSentZcashMe('tx1')).resolves.toBeUndefined();
    }
  });

  test('Tests that nothing is written when no wallet is open or the send gave no txid', async () => {
    await recordSentZcashMe([], { kind: 'verified', username: 'alice' });
    mockWalletId.mockResolvedValue('');
    await recordSentZcashMe(['tx1'], { kind: 'verified', username: 'alice' });
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  test('Tests that a stored record reads as none and storage is not read when no wallet is open', async () => {
    disk.set(
      'zcashme:sent:w1',
      '{"tx1":{"kind":"verified","username":"alice"}}',
    );
    mockWalletId.mockResolvedValue('');
    await expect(readSentZcashMe('tx1')).resolves.toBeUndefined();
    expect(storage.getItem).not.toHaveBeenCalled();
  });

  test('Tests that two records written at once both persist', async () => {
    await Promise.all([
      recordSentZcashMe(['tx1'], { kind: 'verified', username: 'alice' }),
      recordSentZcashMe(['tx2'], { kind: 'unchecked', username: 'bob' }),
    ]);
    await expect(readSentZcashMe('tx1')).resolves.toEqual({
      kind: 'verified',
      username: 'alice',
    });
    await expect(readSentZcashMe('tx2')).resolves.toEqual({
      kind: 'unchecked',
      username: 'bob',
    });
  });
});
