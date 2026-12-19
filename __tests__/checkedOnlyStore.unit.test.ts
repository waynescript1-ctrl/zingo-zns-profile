const mockWalletId = jest.fn(async (): Promise<string> => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  onCheckedOnlyChange,
  readCheckedOnly,
  setCheckedOnly,
} from '@app/services/CheckedOnlyImpl';

const storage = AsyncStorage as unknown as Record<string, jest.Mock>;
const disk = new Map<string, string>();

beforeEach(() => {
  jest.clearAllMocks();
  disk.clear();
  mockWalletId.mockResolvedValue('w1');
  storage.getItem.mockImplementation(async (k: string) => disk.get(k) ?? null);
  storage.setItem.mockImplementation(async (k: string, v: string) => {
    disk.set(k, v);
  });
  storage.removeItem.mockImplementation(async (k: string) => {
    disk.delete(k);
  });
});

describe('checked only store', () => {
  test('Tests that the setting is off when nothing was stored', async () => {
    expect(await readCheckedOnly()).toBe(false);
  });

  test('Tests that turning it on stores it for the open wallet only and turning it off removes the key', async () => {
    await setCheckedOnly(true);
    expect(disk.get('send:checked-only:w1')).toBe('1');
    expect(await readCheckedOnly()).toBe(true);
    mockWalletId.mockResolvedValue('w2');
    expect(await readCheckedOnly()).toBe(false);
    mockWalletId.mockResolvedValue('w1');
    await setCheckedOnly(false);
    expect(disk.has('send:checked-only:w1')).toBe(false);
    expect(await readCheckedOnly()).toBe(false);
  });

  test('Tests that a stored value other than 1 reads off', async () => {
    disk.set('send:checked-only:w1', 'true');
    expect(await readCheckedOnly()).toBe(false);
  });

  test('Tests that with no open wallet nothing is stored and the setting reads off', async () => {
    mockWalletId.mockResolvedValue('');
    await setCheckedOnly(true);
    expect(disk.size).toBe(0);
    expect(await readCheckedOnly()).toBe(false);
  });

  test('Tests that open screens hear each change until they unsubscribe', async () => {
    const heard = jest.fn();
    const stop = onCheckedOnlyChange(heard);
    await setCheckedOnly(true);
    stop();
    await setCheckedOnly(false);
    expect(heard.mock.calls).toEqual([[true]]);
  });
});
