import {
  hasHiddenCharacters,
  memoNameMentions,
  visibleForm,
} from '@app/uris/memoNames';

describe('memoNameMentions', () => {
  test('Tests that a plain name in a memo is read as a name when the memo mentions it', () => {
    expect(memoNameMentions('Thanks! Pay aaron.zec next time.')).toEqual([
      { kind: 'name', alias: 'aaron.zec' },
    ]);
    expect(memoNameMentions('from Shop.ZCASH, (maria.zec)')).toEqual([
      { kind: 'name', alias: 'shop.zcash' },
      { kind: 'name', alias: 'maria.zec' },
    ]);
  });

  test('Tests that a memo without a name, or with a word that only ends like one, mentions nothing', () => {
    expect(memoNameMentions('')).toEqual([]);
    expect(memoNameMentions('for lunch, see you')).toEqual([]);
    expect(memoNameMentions('.zec and file.zecx and zec')).toEqual([]);
  });

  test('Tests that a name with a hidden character or a letter from another alphabet is flagged with the character shown', () => {
    expect(memoNameMentions('pay aa\u200bron.zec')).toEqual([
      { kind: 'lookalike', text: 'aa[U+200B]ron.zec' },
    ]);
    expect(memoNameMentions('pay \u0430aron.zec')).toEqual([
      { kind: 'lookalike', text: '\u0430aron.zec' },
    ]);
    expect(memoNameMentions('pay aaron\u3002zec')).toEqual([
      { kind: 'lookalike', text: 'aaron\u3002zec' },
    ]);
    expect(memoNameMentions('pay aa\u00a0ron.zec')).toEqual([
      { kind: 'lookalike', text: 'aa[U+00A0]ron.zec' },
    ]);
  });

  test('Tests that a bidi override never hides the name it reverses', () => {
    expect(memoNameMentions('to \u202ecez.noraa')).toEqual([
      { kind: 'lookalike', text: '[U+202E]cez.noraa' },
    ]);
    expect(memoNameMentions('to aaron\u202e.zec')).toEqual([
      { kind: 'lookalike', text: 'aaron[U+202E].zec' },
    ]);
  });

  test('Tests that a memo lists each name once and at most three names', () => {
    expect(
      memoNameMentions('a.zec a.zec b.zec c.zec d.zec').map(m =>
        m.kind === 'name' ? m.alias : m.text,
      ),
    ).toEqual(['a.zec', 'b.zec', 'c.zec']);
  });

  test('Tests that visibleForm writes every hidden character as its code point', () => {
    expect(visibleForm('a\u200d\ufeffb')).toBe('a[U+200D][U+FEFF]b');
  });
});

describe('hasHiddenCharacters', () => {
  test.each([
    ['a bidi override', 'u1abc\u202edef'],
    ['a zero-width space', 'u1abc\u200bdef'],
    ['a word joiner', 'u1abc\u2060def'],
    ['a byte order mark', '\ufeffu1abcdef'],
    ['a line break', 'u1abc\ndef'],
    ['a space', 'u1abc def'],
    ['a combining mark', 'u1abc\u0301def'],
  ])('Tests that an address is flagged when it holds %s', (_what, text) => {
    expect(hasHiddenCharacters(text)).toBe(true);
  });

  test('Tests that a plain address is not flagged when it is checked twice in a row', () => {
    expect(hasHiddenCharacters('u1plainaddress0123')).toBe(false);
    expect(hasHiddenCharacters('u1plainaddress0123')).toBe(false);
  });
});
