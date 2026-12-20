const mockWalletId = jest.fn(async (): Promise<string> => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  readAllZnsSent,
  readZnsSent,
  recordZnsSent,
} from '@app/services/ZnsSentImpl';

const storage = AsyncStorage as unknown as Record<string, jest.Mock>;
const disk = new Map<string, string>();
const TX1 = 'a'.repeat(64);
const TX2 = 'b'.repeat(64);
const RECORD = {
  name: 'aaron',
  route: 'nym' as const,
  at: 1_800_000_000_000,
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

describe('sent name store', () => {
  test('Tests that a sent payment keeps the name, route and time under each txid and no address', async () => {
    await recordZnsSent([TX1, TX2], RECORD);
    expect(await readZnsSent(TX1)).toEqual(RECORD);
    expect(await readZnsSent(TX2)).toEqual(RECORD);
    expect(JSON.parse(disk.get('zns:sent:w1') ?? '{}')[TX1]).toEqual({
      name: 'aaron',
      route: 'nym',
      at: RECORD.at,
    });
    expect(disk.get('zns:sent:w1')).not.toMatch(/u1|zs1|t1[0-9a-z]{20}/);
  });

  test('Tests that the records of one wallet stay out of another', async () => {
    await recordZnsSent([TX1], RECORD);
    mockWalletId.mockResolvedValue('w2');
    expect(await readZnsSent(TX1)).toBeUndefined();
  });

  test('Tests that a malformed record, name or txid is never stored or read', async () => {
    await recordZnsSent([TX1], { ...RECORD, name: 'Aaron.zec' });
    await recordZnsSent(['not-a-txid'], RECORD);
    expect(disk.size).toBe(0);
    disk.set(
      'zns:sent:w1',
      JSON.stringify({
        [TX1]: { name: 'aaron', route: 'tor', at: 1 },
        [TX2]: { name: '\u0430aron', route: 'nym', at: 1 },
      }),
    );
    expect(await readZnsSent(TX1)).toBeUndefined();
    expect(await readZnsSent(TX2)).toBeUndefined();
    disk.set('zns:sent:w1', 'not json');
    expect(await readZnsSent(TX1)).toBeUndefined();
  });

  test.each([
    ['a list', '[1]'],
    ['null', 'null'],
    ['a number', '7'],
  ])(
    'Tests that a stored value that is %s reads as no records.',
    async (_label, raw) => {
      disk.set('zns:sent:w1', raw);
      expect(await readZnsSent(TX1)).toBeUndefined();
      expect(await readAllZnsSent()).toEqual({});
    },
  );

  test('Tests that an entry with a missing field or no object reads as no record. A full entry next to it reads back.', async () => {
    disk.set(
      'zns:sent:w1',
      JSON.stringify({
        [TX1]: { name: 'aaron', route: 'nym' },
        [TX2]: null,
        ['c'.repeat(64)]: RECORD,
      }),
    );
    expect(await readAllZnsSent()).toEqual({ ['c'.repeat(64)]: RECORD });
  });

  test('Tests that no name record is read and storage is not asked when no wallet is open', async () => {
    disk.set('zns:sent:w1', JSON.stringify({ [TX1]: RECORD }));
    mockWalletId.mockResolvedValue('');
    expect(await readZnsSent(TX1)).toBeUndefined();
    expect(await readAllZnsSent()).toEqual({});
    expect(storage.getItem).not.toHaveBeenCalled();
  });

  test('Tests that the store keeps the newest 200 payments', async () => {
    for (let i = 0; i < 205; i += 1) {
      await recordZnsSent([i.toString(16).padStart(64, '0')], RECORD);
    }
    const kept = Object.keys(JSON.parse(disk.get('zns:sent:w1') ?? '{}'));
    expect(kept).toHaveLength(200);
    expect(await readZnsSent('0'.repeat(64))).toBeUndefined();
    expect(await readZnsSent((204).toString(16).padStart(64, '0'))).toEqual(
      RECORD,
    );
  });

  test('Tests that all records of the open wallet are read at once and a malformed one is left out', async () => {
    await recordZnsSent([TX1], RECORD);
    const stored = JSON.parse(disk.get('zns:sent:w1') ?? '{}');
    disk.set(
      'zns:sent:w1',
      JSON.stringify({ ...stored, [TX2]: { name: 'x', route: 'tor', at: 1 } }),
    );
    expect(await readAllZnsSent()).toEqual({ [TX1]: RECORD });
    mockWalletId.mockResolvedValue('w2');
    expect(await readAllZnsSent()).toEqual({});
  });
});
