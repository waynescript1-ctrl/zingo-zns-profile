import { readFileSync } from 'node:fs';
import path from 'node:path';

import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';

import en from '@app/translations/en.json';
import es from '@app/translations/es.json';
import pt from '@app/translations/pt.json';
import ru from '@app/translations/ru.json';
import tr from '@app/translations/tr.json';
import kk from '@app/translations/kk.json';
import { addressWords, wordForm, wordLanguage } from '@app/uris/addressWords';
import { WORDS_EN, WORDS_KK, WORDS_RU } from '@app/uris/addressWordLists';

const UA = 'u1l9f0l4348negsncgr9pxd9d3qgm4yca9pj3ecx0zvh4hkje8vd0zjq2y8xj4nq3';
const T = 't1duiEGg7b39nfQee3XaTY4f5McqfyJKhBi';

const lists: Array<[string, readonly string[], RegExp]> = [
  ['en', WORDS_EN, /^[a-z]+$/],
  ['ru', WORDS_RU, /^[а-я]+$/],
  ['kk', WORDS_KK, /^[а-яәғқңөұүһі]+$/],
];

/** The edit distance of two words, counted in code points. */
const distance = (a: string, b: string): number => {
  const x = Array.from(a);
  const y = Array.from(b);
  let row = y.map((_, j) => j + 1);
  row.unshift(0);
  x.forEach((cx, i) => {
    const next = [i + 1];
    y.forEach((cy, j) => {
      next.push(
        Math.min(row[j + 1] + 1, next[j] + 1, row[j] + (cx === cy ? 0 : 1)),
      );
    });
    row = next;
  });
  return row[y.length];
};

const BECH32_DATA = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';

/** A repeatable random unified address, its 64 data characters drawn from SHA-256. */
const randomUa = (seed: number): string => {
  const first = sha256(utf8ToBytes(`ua ${seed}`));
  const bytes = [...Array.from(first), ...Array.from(sha256(first))];
  return `u1${bytes.map(byte => BECH32_DATA[byte % 32]).join('')}`;
};

describe('addressWords', () => {
  test('Tests that a unified address gives the same four words on every run when hashed. The vectors were computed with Node crypto.', () => {
    expect(addressWords(UA, 'en')).toEqual([
      'thunder',
      'chess',
      'ocean',
      'galaxy',
    ]);
    expect(addressWords(UA, 'ru')).toEqual([
      'тюльпан',
      'вода',
      'носок',
      'карась',
    ]);
    expect(addressWords(UA, 'kk')).toEqual([
      'тымақ',
      'бөдене',
      'құдық',
      'жүзім',
    ]);
  });

  test('Tests that a transparent address gives the same four words on every run when hashed. The vectors were computed with Node crypto.', () => {
    expect(addressWords(T, 'en')).toEqual(['jacket', 'soup', 'drum', 'pillow']);
    expect(addressWords(T, 'ru')).toEqual([
      'краб',
      'спутник',
      'журнал',
      'письмо',
    ]);
    expect(addressWords(T, 'kk')).toEqual(['күміс', 'тары', 'емен', 'ожау']);
  });

  test('Tests that Spanish, Portuguese and Turkish fall back to the English words when the app runs in them.', () => {
    expect(wordLanguage('es')).toBe('en');
    expect(addressWords(UA, 'es')).toEqual(addressWords(UA, 'en'));
    expect(addressWords(UA, 'pt')).toEqual(addressWords(UA, 'en'));
    expect(addressWords(UA, 'tr')).toEqual(addressWords(UA, 'en'));
  });

  test('Tests that spaces and the case of a bech32 address leave the words unchanged when the address is pasted in another form.', () => {
    expect(wordForm(`  ${UA.toUpperCase()}\n`)).toBe(UA);
    expect(addressWords(` ${UA.toUpperCase()} `, 'en')).toEqual(
      addressWords(UA, 'en'),
    );
  });

  test('Tests that the case of a transparent address changes the words when one letter changes case. Base58 is case-sensitive.', () => {
    const flipped = `t1D${T.slice(3)}`;
    expect(wordForm(flipped)).toBe(flipped);
    expect(addressWords(flipped, 'en')).not.toEqual(addressWords(T, 'en'));
  });

  test('Tests that a bech32 address in mixed case keeps its case when hashed.', () => {
    const mixed = `U1${UA.slice(2)}`;
    expect(wordForm(mixed)).toBe(mixed);
  });

  test('Tests that no two of 1000 random addresses share all four words when each is hashed. 1000 addresses at 32 bits give a collision chance near 1 in 8600.', () => {
    const addresses = new Set(
      Array.from({ length: 1000 }, (_, i) => randomUa(i)),
    );
    const seen = new Set(
      [...addresses].map(address => addressWords(address, 'en').join(' ')),
    );
    expect(addresses.size).toBe(1000);
    expect(seen.size).toBe(1000);
  });

  test('Tests that addresses one character apart give other words when they are hashed.', () => {
    const near = `${UA.slice(0, -1)}${UA.endsWith('q') ? 'p' : 'q'}`;
    expect(addressWords(near, 'en')).not.toEqual(addressWords(UA, 'en'));
  });

  test('Tests that the words module imports only the hash library and its word lists when its source is read. The words never leave the phone and are never stored.', () => {
    const imports = ['addressWords.ts', 'addressWordLists.ts'].flatMap(file =>
      Array.from(
        readFileSync(
          path.join(__dirname, '..', 'app', 'uris', file),
          'utf8',
        ).matchAll(/from '([^']+)'/g),
        ([, source]) => source,
      ),
    );
    expect(imports.sort()).toEqual([
      './addressWordLists',
      '@noble/hashes/sha2.js',
      '@noble/hashes/utils.js',
    ]);
  });
});

describe('address word lists', () => {
  test.each(lists)(
    'Tests that the %s list holds 256 distinct words when it is loaded.',
    (_lang, list) => {
      expect(list).toHaveLength(256);
      expect(new Set(list).size).toBe(256);
    },
  );

  test.each(lists)(
    'Tests that every %s word holds lower-case letters of its alphabet only when it is checked. Hidden, bidi and spacing characters fail the pattern.',
    (_lang, list, letters) => {
      expect(list.filter(word => !letters.test(word))).toEqual([]);
      expect(
        list.filter(word =>
          /[\p{Cf}\p{Cc}\p{Z}\u034f\u115f\u1160\u3164\uffa0]/u.test(word),
        ),
      ).toEqual([]);
      expect(list.filter(word => word.normalize('NFC') !== word)).toEqual([]);
    },
  );

  test.each(lists)(
    'Tests that any two %s words differ by at least two letters when compared. One letter apart reads alike over the phone.',
    (_lang, list) => {
      const close: string[] = [];
      list.forEach((a, i) =>
        list.slice(i + 1).forEach(b => {
          if (distance(a, b) < 2) {
            close.push(`${a}/${b}`);
          }
        }),
      );
      expect(close).toEqual([]);
    },
  );
});

describe('address words copy', () => {
  test.each([
    ['en', en],
    ['es', es],
    ['pt', pt],
    ['ru', ru],
    ['tr', tr],
    ['kk', kk],
  ])(
    'Tests that the %s catalog has the label with {words} and the note when it is loaded.',
    (_lang, catalog) => {
      expect(catalog.addresswords.label).toContain('{words}');
      expect(catalog.addresswords.note.length).toBeGreaterThan(40);
      expect(catalog.addresswords.note).not.toMatch(/\u2014/);
    },
  );
});
