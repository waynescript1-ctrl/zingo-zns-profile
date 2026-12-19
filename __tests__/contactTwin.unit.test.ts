import { contactTwin } from '@app/uris/confusable';

const KNOWN = ['aaron', 'maria'];

describe('contactTwin', () => {
  test('Tests that a digit or letter swap of a saved name is its twin when typed or labelled', () => {
    expect(contactTwin('aar0n.zec', KNOWN)).toBe('aaron');
    expect(contactTwin('rnaria', KNOWN)).toBe('maria');
    expect(contactTwin('AAR0N.ZCASH', KNOWN)).toBe('aaron');
  });

  test('Tests that a name with a letter from another alphabet is the twin of the saved name it is drawn like', () => {
    expect(contactTwin('\u0430aron.zec', KNOWN)).toBe('aaron');
    expect(contactTwin('m\u0430ri\u0430', KNOWN)).toBe('maria');
    expect(contactTwin('\u03bfaron.zec', ['oaron'])).toBe('oaron');
  });

  test('Tests that hidden characters and wide letters are no disguise when they hide a saved name', () => {
    expect(contactTwin('aa\u200bron.zec', KNOWN)).toBe('aaron');
    expect(contactTwin('\uff41aron.zec', KNOWN)).toBe('aaron');
  });

  test('Tests that the saved name itself and an unrelated name have no twin', () => {
    expect(contactTwin('aaron.zec', KNOWN)).toBeUndefined();
    expect(contactTwin('Aaron', KNOWN)).toBeUndefined();
    expect(contactTwin('bob.zec', KNOWN)).toBeUndefined();
    expect(contactTwin('', KNOWN)).toBeUndefined();
    expect(contactTwin('aar0n.zec', [])).toBeUndefined();
    expect(contactTwin('\u4e2d\u6587.zec', KNOWN)).toBeUndefined();
  });
});
