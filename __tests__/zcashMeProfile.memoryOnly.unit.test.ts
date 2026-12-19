import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import {
  clearZcashMeCache,
  lookupZcashMe,
  peekZcashMe,
  zcashMeCacheSize,
} from '@app/uris/zcashMeProfile';

const json = (status: number, body: unknown) =>
  jest.fn(async (_url: string, _init: { signal: AbortSignal }) => ({
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'content-type' ? 'application/json' : null,
    },
    text: async () => JSON.stringify(body),
  }));

const profile = {
  username: 'alice',
  display_name: 'Alice',
  address: 'u1pay',
  address_verified: true,
  last_verified_at: '2025-10-23T10:58:54.721199+00:00',
  links: [],
};

const writes = () => [
  jest.mocked(AsyncStorage.setItem),
  jest.mocked(Keychain.setGenericPassword),
];

beforeEach(() => {
  jest.clearAllMocks();
  clearZcashMeCache();
});

test('Tests that a found profile and a missing name are written to no store when Zcash.me answers. The answers are kept in memory.', async () => {
  const spies = writes();
  await lookupZcashMe('alice', { fetchImpl: json(200, profile) });
  await lookupZcashMe('nobody', { fetchImpl: json(404, null) });
  expect(zcashMeCacheSize()).toBe(2);
  expect(peekZcashMe('alice')?.kind).toBe('profile');
  spies.forEach(spy => expect(spy).not.toHaveBeenCalled());
});

test('Tests that no answer is left when the cache is cleared, as on a new launch. Nothing is read back from a store.', async () => {
  await lookupZcashMe('alice', { fetchImpl: json(200, profile) });
  clearZcashMeCache();
  expect(peekZcashMe('alice')).toBeUndefined();
  expect(zcashMeCacheSize()).toBe(0);
  expect(AsyncStorage.getItem).not.toHaveBeenCalled();
});
