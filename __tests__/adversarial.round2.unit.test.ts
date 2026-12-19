/**
 * Hostile inputs outside Send: address words, the own name request, the
 * copy watch, the per-wallet stores and the names a twin is compared with.
 * Each test asserts the safe outcome.
 */
const mockWalletId = jest.fn(async (): Promise<string> => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import { addressWords } from '@app/uris/addressWords';
import { contactTwin, knownNames } from '@app/uris/confusable';
import { nameRequestUri, ownAliasFor } from '@app/uris/nameRequest';
import { qrLabelClaim } from '@app/uris/qrLabel';
import {
  COPY_WATCH_MS,
  forgetCopy,
  noteCopy,
  swappedPaste,
} from '@app/utils/copyWatch';
import { readCheckedOnly, setCheckedOnly } from '@app/services/CheckedOnlyImpl';
import { readZnsSent, recordZnsSent } from '@app/services/ZnsSentImpl';
import { recordSentZcashMe } from '@app/services/ZcashMeSentImpl';

const storage = AsyncStorage as unknown as Record<string, jest.Mock>;
const disk = new Map<string, string>();

const UA = 'u1mine7wq3r9h0m4ld8x2kfz6tq5n0yp3c8vj2s7g4e9ha6r1u5m3k8d2xq9f';
const OTHER = 'u1zz8kq2w7c5n3p0r6t4y1x9v8b7m6l5k4j3h2g1f0d9s8a7q6w5e4r3t2y1u0';

beforeEach(() => {
  jest.clearAllMocks();
  disk.clear();
  forgetCopy();
  mockWalletId.mockResolvedValue('w1');
  storage.getItem.mockImplementation(async (k: string) => disk.get(k) ?? null);
  storage.setItem.mockImplementation(async (k: string, v: string) => {
    disk.set(k, v);
  });
  storage.removeItem.mockImplementation(async (k: string) => {
    disk.delete(k);
  });
});

describe('address words under hostile addresses', () => {
  test('Tests that two addresses differing only in their last characters give other words', () => {
    const a = `${UA.slice(0, -2)}aa`;
    const b = `${UA.slice(0, -2)}ab`;
    const c = `${UA.slice(0, -1)}q`;
    expect(addressWords(a, 'en')).not.toEqual(addressWords(b, 'en'));
    expect(addressWords(a, 'en')).not.toEqual(addressWords(c, 'en'));
  });

  test('Tests that a hidden character in an address changes its words, so a disguised address never borrows the words of the real one', () => {
    expect(addressWords(`${UA}\u200b`, 'en')).not.toEqual(
      addressWords(UA, 'en'),
    );
    expect(addressWords(`u1\u200b${UA.slice(2)}`, 'en')).not.toEqual(
      addressWords(UA, 'en'),
    );
  });

  test('Tests that transparent, testnet and non-address input give four words without throwing, and a testnet twin of a mainnet address gives other words', () => {
    for (const text of [
      't1Xyz000000000000000000000000000000',
      'utest1abc',
      'hello world',
      '',
      '\u202e',
    ]) {
      expect(addressWords(text, 'ru')).toHaveLength(4);
    }
    expect(addressWords(`utest1${UA.slice(3)}`, 'en')).not.toEqual(
      addressWords(UA, 'en'),
    );
  });
});

describe('own name request under a rotated address', () => {
  test('Tests that a name checked for one diversified address offers no request for the next one', () => {
    const own = {
      kind: 'own-name' as const,
      alias: 'alice.zcash',
      address: UA,
    };
    expect(ownAliasFor(own, OTHER)).toBeUndefined();
    expect(ownAliasFor(own, `${UA} `)).toBeUndefined();
    expect(ownAliasFor(own, UA.toUpperCase())).toBeUndefined();
    expect(ownAliasFor(own, UA)).toBe('alice.zcash');
  });

  test('Tests that the request label reads as exactly the checked name and carries nothing else', () => {
    const uri = nameRequestUri(UA, 'alice.zcash');
    expect(uri).toBe(`zcash:${UA}?label=alice.zcash`);
    expect(qrLabelClaim('alice.zcash')).toEqual({
      kind: 'name',
      alias: 'alice.zcash',
    });
  });
});

describe('copy watch under hostile pastes', () => {
  const NOW = 1_000_000;

  test('Tests that a paste of exactly 20 new characters counts as a paste', () => {
    noteCopy(UA, NOW);
    const start = OTHER.slice(0, OTHER.length - 20);
    expect(swappedPaste(start, OTHER, NOW + 1)).toBe(OTHER);
    expect(swappedPaste(OTHER.slice(0, -19), OTHER, NOW + 1)).toBeUndefined();
  });

  test('Tests that whitespace and a newline around a swapped paste do not hide it', () => {
    noteCopy(UA, NOW);
    expect(swappedPaste('', `  ${OTHER}\n`, NOW + 1)).toBe(OTHER);
    expect(swappedPaste('', `\n${UA}\t`, NOW + 1)).toBeUndefined();
  });

  test('Tests that a swapped address pasted over an address already in To is flagged although the length stays the same', () => {
    noteCopy(UA, NOW);
    const before = `u1${OTHER.slice(2).split('').reverse().join('')}`;
    expect(before).toHaveLength(OTHER.length);
    expect(swappedPaste(before, OTHER, NOW + 1)).toBe(OTHER);
    expect(swappedPaste(OTHER, UA, NOW + 1)).toBeUndefined();
  });

  test('Tests that a poisoned address that keeps the first and last characters of the one in To is still flagged when pasted over it', () => {
    noteCopy(UA, NOW);
    const poisoned = `${OTHER.slice(0, 8)}${'x'.repeat(OTHER.length - 16)}${OTHER.slice(-8)}`;
    expect(swappedPaste(OTHER, poisoned, NOW + 1)).toBe(poisoned);
  });

  test('Tests that one typed or deleted character over an address is never taken for a paste', () => {
    noteCopy(UA, NOW);
    expect(swappedPaste(OTHER.slice(0, -1), OTHER, NOW + 1)).toBeUndefined();
    expect(swappedPaste(OTHER, OTHER.slice(0, -1), NOW + 1)).toBeUndefined();
  });

  test('Tests that after the app sat in the background for over a minute nothing is flagged, and nothing is flagged when the clock went back', () => {
    noteCopy(UA, NOW);
    expect(swappedPaste('', OTHER, NOW + COPY_WATCH_MS + 1)).toBeUndefined();
    expect(swappedPaste('', OTHER, NOW - 5)).toBeUndefined();
  });
});

describe('per-wallet stores under hostile ids and records', () => {
  test('Tests that only checked recipients set in one wallet stays off in another, also one whose id starts the same, and reads off after the key goes', async () => {
    await setCheckedOnly(true);
    mockWalletId.mockResolvedValue('w10');
    expect(await readCheckedOnly()).toBe(false);
    mockWalletId.mockResolvedValue('w1');
    expect(await readCheckedOnly()).toBe(true);
    disk.delete('send:checked-only:w1');
    expect(await readCheckedOnly()).toBe(false);
  });

  test('Tests that the sent name store never holds an address, even when a caller passes one in the record', async () => {
    const txid = 'f'.repeat(64);
    await recordZnsSent([txid], {
      name: 'aaron',
      route: 'nym',
      at: 1,
      address: UA,
      memo: 'hi',
    } as never);
    const stored = disk.get('zns:sent:w1') ?? '';
    expect(stored).not.toContain(UA);
    expect(stored).not.toMatch(/u1|zs1|utest1|t1[0-9A-Za-z]{20}|memo/);
    expect(await readZnsSent(txid)).toEqual({
      name: 'aaron',
      route: 'nym',
      at: 1,
    });
  });
});

test('Tests that the Zcash.me send store never holds an address, even when a caller passes one in the record', async () => {
  await recordSentZcashMe(['e'.repeat(64)], {
    kind: 'verified',
    username: 'aaron',
    address: UA,
  } as never);
  expect(disk.get('zcashme:sent:w1')).not.toContain(UA);
});

describe('contact twin with hidden characters in the saved name', () => {
  const contact = (label: string) =>
    new AddressBookFileClass(
      label,
      UA,
      '#e35f36',
      false,
      ChainNameEnum.mainChainName,
      'ZEC',
    );

  test('Tests that a saved name with a hidden character is still compared, so a look-alike of how it reads is flagged', () => {
    const known = knownNames([contact('aaron\u200b')], []);
    expect(contactTwin('aar0n.zec', known)).toBe('aaron');
    expect(
      contactTwin('aar0n.zec', knownNames([contact('\u202eaaron')], [])),
    ).toBe('aaron');
  });
});
