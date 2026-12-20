import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import { confusableWith, knownNames, skeleton } from '@app/uris/confusable';

const entry = (label: string, znsAlias?: string, own = false, chain = 'ZEC') =>
  new AddressBookFileClass(
    label,
    'u1x',
    '#000000',
    own,
    ChainNameEnum.mainChainName,
    chain,
    znsAlias,
  );

describe('Latin look-alike names', () => {
  test.each([
    ['a1ice', 'alice'],
    ['paypa1', 'paypal'],
    ['rnaria', 'maria'],
    ['b0b', 'bob'],
    ['iinda', 'linda'],
    ['vvill', 'will'],
    ['RNaria', 'maria'],
  ])(
    'Tests that %j reads like %j when the user knows the second name',
    (typed, known) => {
      expect(confusableWith(typed, ['zooko', known])).toEqual({
        kind: 'confusable',
        known,
      });
    },
  );

  test.each([
    ['alice', ['alice']],
    ['alice', ['alice', 'a1ice']],
    ['a1ice', ['alice', 'a1ice']],
    ['bob', []],
    ['a1ice', []],
    ['alicia', ['alice']],
    ['', ['alice']],
  ])(
    'Tests that %j reads as distinct when the known names are %j. A name the user knows and a name with no known twin pass.',
    (typed, known) => {
      expect(confusableWith(typed, known)).toEqual({ kind: 'distinct' });
    },
  );

  test('Tests that the skeleton folds each look-alike group into one letter when the name holds several', () => {
    expect(skeleton('rn0vv1i')).toBe('mowll');
    expect(skeleton('maria')).toBe(skeleton('rnaria'));
  });

  test('Tests that the known names come from Zcash entries of the address book and past ZNS payments when the book holds other entries too. Own addresses, other chains and labels outside the ZNS rule give no name.', () => {
    const names = knownNames(
      [
        entry('Maria'),
        entry('Pepe Smith', 'pepe.zcash'),
        entry('Mine', undefined, true),
        entry('btcfriend', undefined, false, 'BTC'),
      ],
      ['zooko'],
    );
    expect(names.sort()).toEqual(['maria', 'pepe', 'zooko']);
  });

  test('Tests that the check makes no network request when it compares names', () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    confusableWith('a1ice', knownNames([entry('alice')], ['paypal']));
    confusableWith('paypa1', knownNames([entry('alice')], ['paypal']));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    ['maria.zec', 'rnaria'],
    ['Maria.ZCASH', 'rnaria'],
    ['aaron.zec', 'aar0n'],
    ['paypal.zcash', 'paypa1'],
  ])(
    'Tests that a contact labelled %j counts as a known name and %j reads like it when the contact was saved without a ZNS name',
    (label, typed) => {
      const known = knownNames([entry(label)], []);
      expect(confusableWith(typed, known)).toEqual({
        kind: 'confusable',
        known: label.toLowerCase().replace(/\.(zec|zcash)$/, ''),
      });
    },
  );
});
