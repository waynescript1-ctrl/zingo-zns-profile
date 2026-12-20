const mockWalletId = jest.fn(async (): Promise<string | undefined> => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { dayOf, recheckDue, RECHECK_AFTER_DAYS } from '@app/uris/znsRecheckDue';
import {
  forgetZnsChecked,
  markZnsChecked,
  readZnsCheckedDays,
} from '@app/services/ZnsCheckedImpl';

const disk = new Map<string, string>();

beforeEach(() => {
  jest.clearAllMocks();
  disk.clear();
  mockWalletId.mockResolvedValue('w1');
  jest
    .mocked(AsyncStorage.getItem)
    .mockImplementation(async (k: string) => disk.get(k) ?? null);
  jest
    .mocked(AsyncStorage.setItem)
    .mockImplementation(async (k: string, v: string) => {
      disk.set(k, v);
    });
  jest.mocked(AsyncStorage.removeItem).mockImplementation(async (k: string) => {
    disk.delete(k);
  });
});

describe('recheckDue', () => {
  const today = 20_000;
  test('Tests that a name checked 29 or 30 days ago is not due and one checked 31 days ago is', () => {
    expect(RECHECK_AFTER_DAYS).toBe(30);
    expect(recheckDue(today - 29, today)).toBe(false);
    expect(recheckDue(today - 30, today)).toBe(false);
    expect(recheckDue(today - 31, today)).toBe(true);
  });

  test('Tests that a name with no recorded check is due and one checked today is not', () => {
    expect(recheckDue(undefined, today)).toBe(true);
    expect(recheckDue(today, today)).toBe(false);
  });

  test('Tests that the day number counts whole UTC days', () => {
    expect(dayOf(0)).toBe(0);
    expect(dayOf(86_400_000 - 1)).toBe(0);
    expect(dayOf(86_400_000)).toBe(1);
  });
});

describe('ZNS check day store', () => {
  test('Tests that a check day is kept under the open wallet by bare name and a new check replaces it', async () => {
    await markZnsChecked('pepe', 100);
    await markZnsChecked('pepe', 131);
    expect(JSON.parse(disk.get('zns:checked:w1') ?? '')).toEqual({ pepe: 131 });
    await expect(readZnsCheckedDays()).resolves.toEqual({ pepe: 131 });
  });

  test('Tests that a check of a text that is no bare name is not kept. A bare name checked with it is kept.', async () => {
    await markZnsChecked('pepe.zec', 100);
    await markZnsChecked('\u0440epe', 100);
    await markZnsChecked('pepe', 101);
    await expect(readZnsCheckedDays()).resolves.toEqual({ pepe: 101 });
  });

  test('Tests that forgetting the last name removes the stored value', async () => {
    await markZnsChecked('pepe', 100);
    await forgetZnsChecked('pepe');
    expect(disk.has('zns:checked:w1')).toBe(false);
  });

  test('Tests that a damaged value or entries that are no name and day read as none', async () => {
    disk.set('zns:checked:w1', 'not json');
    await expect(readZnsCheckedDays()).resolves.toEqual({});
    disk.set(
      'zns:checked:w1',
      JSON.stringify({ pepe: 5, 'u1x.zec': 5, bob: -1, eve: 1.5, al: 'x' }),
    );
    await expect(readZnsCheckedDays()).resolves.toEqual({ pepe: 5 });
  });

  test.each([
    ['a list', '[["pepe",5]]'],
    ['null', 'null'],
    ['a number', '5'],
  ])(
    'Tests that a stored value that is %s reads as no check days.',
    async (_label, raw) => {
      disk.set('zns:checked:w1', raw);
      await expect(readZnsCheckedDays()).resolves.toEqual({});
    },
  );

  test('Tests that nothing is stored or read without an open wallet', async () => {
    mockWalletId.mockResolvedValue(undefined);
    await markZnsChecked('pepe', 1);
    expect(disk.size).toBe(0);
    await expect(readZnsCheckedDays()).resolves.toEqual({});
  });
});
