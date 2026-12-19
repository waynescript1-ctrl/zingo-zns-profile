const mockWalletId = jest.fn(async () => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { contactZcashMe } from '@app/uris/contactZcashMe';
import {
  clearZcashMeCache,
  lookupZcashMe,
  peekZcashMe,
} from '@app/uris/zcashMeProfile';
import type { ZcashMeLookup } from '@app/uris/zcashMeProfile';
import {
  readZcashMeByName,
  recordSentZcashMe,
} from '@app/services/ZcashMeSentImpl';

const storage = AsyncStorage as unknown as Record<string, jest.Mock>;
const disk = new Map<string, string>();

const profile = (address: string, addressVerified: boolean): ZcashMeLookup => ({
  kind: 'profile',
  profile: { username: 'pepe', address, addressVerified, links: [] },
});

const answer = (body: object, status = 200) =>
  jest.fn(async () => ({
    status,
    headers: {
      get: (h: string) => (h === 'content-type' ? 'application/json' : null),
    },
    text: async () => JSON.stringify(body),
  })) as unknown as typeof fetch;

beforeEach(() => {
  jest.clearAllMocks();
  clearZcashMeCache();
  disk.clear();
  storage.getItem.mockImplementation(async (k: string) => disk.get(k) ?? null);
  storage.setItem.mockImplementation(async (k: string, v: string) => {
    disk.set(k, v);
  });
});

describe('the Zcash.me line of a contact', () => {
  test.each([
    [profile('u1pepe', true), 'verified'],
    [profile('u1pepe', false), 'unverified'],
    [profile('u1other', true), 'other-address'],
    [{ kind: 'not-found' } as ZcashMeLookup, 'none'],
    [{ kind: 'network' } as ZcashMeLookup, 'no-answer'],
    [{ kind: 'aborted' } as ZcashMeLookup, 'no-answer'],
    [{ kind: 'mixnet' } as ZcashMeLookup, 'mixnet'],
  ])(
    'Tests that a fresh lookup %j shows %s for the contact address when the name was asked this session',
    (cached, kind) => {
      expect(
        contactZcashMe({
          alias: 'Pepe.zcash',
          address: 'u1pepe',
          cached,
          sent: { kind: 'verified', username: 'pepe' },
        }),
      ).toEqual({ kind, username: 'pepe', when: 'now' });
    },
  );

  test.each([
    ['verified'],
    ['unverified'],
    ['other-address'],
    ['unchecked'],
  ] as const)(
    'Tests that the last payment record %s shows when nothing was asked this session',
    kind => {
      expect(
        contactZcashMe({
          alias: 'pepe.zec',
          address: 'u1pepe',
          sent: { kind, username: 'pepe' },
        }),
      ).toEqual({ kind, username: 'pepe', when: 'payment' });
    },
  );

  test('Tests that a contact says it was never checked when no lookup and no payment exist', () => {
    expect(contactZcashMe({ alias: 'pepe.zec', address: 'u1pepe' })).toEqual({
      kind: 'unchecked',
      username: 'pepe',
      when: 'never',
    });
  });

  test('Tests that a contact without a ZNS name, or with a name Zcash.me would refuse, has no line', () => {
    expect(contactZcashMe({ alias: undefined, address: 'u1pepe' })).toEqual({
      kind: 'no-name',
    });
    expect(
      contactZcashMe({ alias: 'p\u0435pe.zec', address: 'u1pepe' }),
    ).toEqual({ kind: 'no-name' });
  });
});

describe('reading what is known without asking', () => {
  test('Tests that the cache answers only once a lookup has settled, and never starts one', async () => {
    const fetchImpl = answer({ address: 'u1pepe', address_verified: true });
    expect(peekZcashMe('pepe')).toBeUndefined();
    const pending = lookupZcashMe('pepe', { fetchImpl });
    expect(peekZcashMe('Pepe.zcash')).toBeUndefined();
    await pending;
    expect(peekZcashMe('Pepe.zcash')).toMatchObject({ kind: 'profile' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test('Tests that the newest payment record of each name is read when the book opens', async () => {
    await recordSentZcashMe(['tx1'], { kind: 'unchecked', username: 'pepe' });
    await recordSentZcashMe(['tx2'], { kind: 'verified', username: 'maria' });
    await recordSentZcashMe(['tx3'], {
      kind: 'other-address',
      username: 'pepe',
    });
    await expect(readZcashMeByName()).resolves.toEqual({
      pepe: { kind: 'other-address', username: 'pepe' },
      maria: { kind: 'verified', username: 'maria' },
    });
  });

  test('Tests that no records are read when no wallet is open', async () => {
    mockWalletId.mockResolvedValueOnce(undefined as unknown as string);
    await expect(readZcashMeByName()).resolves.toEqual({});
  });
});
