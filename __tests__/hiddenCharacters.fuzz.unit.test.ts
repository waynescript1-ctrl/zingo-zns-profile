/* eslint-disable no-bitwise */
/**
 * A seeded fuzz of the hidden-character helpers over four fixed strings and
 * the same 10000 seeded strings on every run.
 */
import { hasHiddenCharacters, visibleForm } from '@app/uris/memoNames';
import { cleaned } from '@app/uris/znsName';

const SEED = 0x2b1d2026;
const COUNT = 10000;
const HIDDEN = /[\p{Cf}\p{Cc}\p{Mn}\p{Me}\p{Z}\u115f\u1160\u3164\uffa0\u180e]/u;
const BIDI = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const EDGE = /^[\s\u200b-\u200d\u2060\ufeff]|[\s\u200b-\u200d\u2060\ufeff]$/;
const WIDE_DOTS = /[\uff0e\u3002\uff61]/;

/** mulberry32: a small seeded generator. */
const prng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const BITS = [
  'alice',
  'aaron',
  'u1qpzry9x8',
  '.',
  '.zec',
  '.zcash',
  '[U+200B]',
  ' ',
  '\n',
  '\t',
  '\u00a0',
  '\u2028',
  '\u3000',
  '\u0000',
  '\u007f',
  '\u0085',
  '\u00ad',
  '\u061c',
  '\u200b',
  '\u200c',
  '\u200d',
  '\u200e',
  '\u200f',
  '\u202a',
  '\u202b',
  '\u202c',
  '\u202d',
  '\u202e',
  '\u2060',
  '\u2066',
  '\u2067',
  '\u2068',
  '\u2069',
  '\ufeff',
  '\u0301',
  '\u0489',
  '\u20e3',
  '\ufe0f',
  '\u{e0041}',
  '\u{1f468}\u200d\u{1f469}',
  '\ud800',
  '\udc00',
  '\u{1f600}',
  '\u115f',
  '\u1160',
  '\u3164',
  '\uffa0',
  '\u180e',
  '\u0430',
  '\uff0e',
  '\u3002',
  '\uff61',
];

const FIXED = [
  'alice\u200b.',
  'alice\u200b\uff0e',
  'alice.\u200b',
  'u1qpzry9x8\u{e0041}',
];

const inputs: string[] = (() => {
  const rand = prng(SEED);
  return FIXED.concat(
    Array.from({ length: COUNT }, () =>
      Array.from(
        { length: Math.floor(rand() * 12) },
        () => BITS[Math.floor(rand() * BITS.length)],
      ).join(''),
    ),
  );
})();

describe('visibleForm over 10000 seeded strings', () => {
  test('Tests that visibleForm returns text with no hidden or bidi character when the input mixes bidi controls, joiners, combining marks and lone surrogates. It never throws.', () => {
    const bad = inputs.filter(text => {
      const shown = visibleForm(text);
      return HIDDEN.test(shown) || BIDI.test(shown);
    });
    expect(bad).toEqual([]);
  });

  test('Tests that visibleForm gives the same text when it runs on its own output', () => {
    const bad = inputs.filter(text => {
      const shown = visibleForm(text);
      return visibleForm(shown) !== shown;
    });
    expect(bad).toEqual([]);
  });

  test('Tests that hasHiddenCharacters is true exactly when visibleForm changes the text, and false on the output of visibleForm', () => {
    const bad = inputs.filter(text => {
      const shown = visibleForm(text);
      return (
        hasHiddenCharacters(text) !== (shown !== text) ||
        hasHiddenCharacters(shown)
      );
    });
    expect(bad).toEqual([]);
  });
});

describe('cleaned over 10000 seeded strings', () => {
  test('Tests that a cleaned name has no invisible edge and no wide dot when the input mixes them with closing dots. It never throws.', () => {
    const bad = inputs.filter(text => {
      const out = cleaned(text);
      return EDGE.test(out) || WIDE_DOTS.test(out);
    });
    expect(bad.slice(0, 5).map(text => JSON.stringify(text))).toEqual([]);
  });
});
