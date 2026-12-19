const mockWalletId = jest.fn(async () => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { pinFingerprint, pinOf } from '@app/uris/znsPin';
import {
  forgetZnsPin,
  pinZnsAddress,
  readZnsPins,
} from '@app/services/ZnsPinImpl';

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

describe('ZNS pin store', () => {
  test('Tests that a pin is kept under the open wallet as a fingerprint of the address', async () => {
    await pinZnsAddress('pepe', 'u1pay');
    expect(JSON.parse(disk.get('zns:pins:w1') ?? '')).toEqual({
      pepe: pinOf('u1pay'),
    });
    expect(disk.get('zns:pins:w1')).not.toContain('u1pay');
    await expect(readZnsPins()).resolves.toEqual({
      pepe: pinOf('u1pay'),
    });
  });

  test('Tests that a later payment replaces the pin of the name and keeps the other names', async () => {
    await pinZnsAddress('pepe', 'u1pay');
    await pinZnsAddress('maria', 'u1maria');
    await pinZnsAddress('pepe', 'u1new');
    await expect(readZnsPins()).resolves.toEqual({
      pepe: pinOf('u1new'),
      maria: pinOf('u1maria'),
    });
  });

  test('Tests that forgetting the last pin removes the key', async () => {
    await pinZnsAddress('pepe', 'u1pay');
    await pinZnsAddress('maria', 'u1maria');
    await forgetZnsPin('pepe');
    await expect(readZnsPins()).resolves.toEqual({
      maria: pinOf('u1maria'),
    });
    await forgetZnsPin('maria');
    expect(disk.has('zns:pins:w1')).toBe(false);
  });

  test('Tests that each wallet reads only its own pins', async () => {
    await pinZnsAddress('pepe', 'u1pay');
    mockWalletId.mockResolvedValue('w2');
    await expect(readZnsPins()).resolves.toEqual({});
  });

  test('Tests that nothing is read or written when no wallet is open', async () => {
    mockWalletId.mockResolvedValue('');
    await pinZnsAddress('pepe', 'u1pay');
    await expect(readZnsPins()).resolves.toEqual({});
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  test('Tests that a damaged stored value reads as no pins. The cases are broken JSON, an array and entries that are not fingerprints.', async () => {
    for (const raw of ['{not json', '["a"]', '{"pepe":"u1pay","x":3}']) {
      disk.set('zns:pins:w1', raw);
      await expect(readZnsPins()).resolves.toEqual({});
    }
  });

  test('Tests that two pins written at once both persist', async () => {
    await Promise.all([
      pinZnsAddress('pepe', 'u1pepe'),
      pinZnsAddress('maria', 'u1maria'),
    ]);
    await expect(readZnsPins()).resolves.toEqual({
      pepe: pinOf('u1pepe'),
      maria: pinOf('u1maria'),
    });
  });

  test('Tests that a pin and a forget written at once both apply', async () => {
    await pinZnsAddress('pepe', 'u1pepe');
    await Promise.all([
      pinZnsAddress('maria', 'u1maria'),
      forgetZnsPin('pepe'),
    ]);
    await expect(readZnsPins()).resolves.toEqual({
      maria: pinOf('u1maria'),
    });
  });

  test('Tests that a failed write leaves the next write working', async () => {
    storage.setItem.mockRejectedValueOnce(new Error('disk'));
    await expect(pinZnsAddress('pepe', 'u1pepe')).rejects.toThrow('disk');
    await pinZnsAddress('maria', 'u1maria');
    await expect(readZnsPins()).resolves.toEqual({
      maria: pinOf('u1maria'),
    });
  });

  const first = { txid: 'a'.repeat(64), height: 10 };
  const again = { txid: 'c'.repeat(64), height: 20 };

  test('Tests that a pin written before registrations were kept reads as a pin without one. The stored value is a bare fingerprint string.', async () => {
    disk.set('zns:pins:w1', JSON.stringify({ pepe: pinFingerprint('u1pay') }));
    await expect(readZnsPins()).resolves.toEqual({
      pepe: { fingerprint: pinFingerprint('u1pay') },
    });
  });

  test('Tests that the next payment stores the registration when an old pin lacks one', async () => {
    disk.set('zns:pins:w1', JSON.stringify({ pepe: pinFingerprint('u1pay') }));
    await pinZnsAddress('pepe', 'u1pay', first);
    expect(JSON.parse(disk.get('zns:pins:w1') ?? '')).toEqual({
      pepe: { fingerprint: pinFingerprint('u1pay'), registration: first },
    });
  });

  test('Tests that a payment replaces the registration when the name was registered again', async () => {
    await pinZnsAddress('pepe', 'u1pay', first);
    await pinZnsAddress('pepe', 'u1pay', again);
    await expect(readZnsPins()).resolves.toEqual({
      pepe: pinOf('u1pay', again),
    });
  });

  test('Tests that a payment keeps the pinned registration when its lookup named none', async () => {
    await pinZnsAddress('pepe', 'u1pay', first);
    await pinZnsAddress('pepe', 'u1new');
    await expect(readZnsPins()).resolves.toEqual({
      pepe: pinOf('u1new', first),
    });
  });

  test('Tests that a damaged registration is dropped and its fingerprint kept when the pin is read', async () => {
    disk.set(
      'zns:pins:w1',
      JSON.stringify({
        pepe: {
          fingerprint: pinFingerprint('u1pay'),
          registration: { txid: 'xyz', height: -1 },
        },
        maria: { registration: first },
      }),
    );
    await expect(readZnsPins()).resolves.toEqual({
      pepe: pinOf('u1pay'),
    });
  });
});
