import {
  FRESH_BLOCKS,
  freshCheckFor,
  minutesSince,
  registrationAge,
} from '@app/uris/znsAge';

const at = (height: number) => ({ txid: 'a'.repeat(64), height });

describe('registrationAge', () => {
  test('Tests that a registration reads as fresh when it is less than a day of blocks below the tip.', () => {
    expect(registrationAge(at(2_000_000 - 10), 2_000_000)).toEqual({
      kind: 'fresh',
      blocks: 10,
    });
  });

  test('Tests that a registration reads as settled when it is a full day of blocks below the tip.', () => {
    expect(registrationAge(at(2_000_000 - FRESH_BLOCKS), 2_000_000)).toEqual({
      kind: 'settled',
    });
  });

  test('Tests that a registration reads as fresh when the indexer is ahead of the tip.', () => {
    expect(registrationAge(at(2_000_005), 2_000_000)).toEqual({
      kind: 'fresh',
      blocks: 0,
    });
  });

  test.each([
    ['no registration', undefined, 2_000_000],
    ['a zero tip', at(10), 0],
    ['a tip that is not an integer', at(10), Number.NaN],
  ])(
    'Tests that the age reads as unknown when there is %s.',
    (_l, reg, tip) => {
      expect(registrationAge(reg, tip)).toEqual({ kind: 'unknown' });
    },
  );
});

describe('freshCheckFor', () => {
  const fresh = { kind: 'fresh' as const, blocks: 3 };

  test('Tests that a fresh name gets the caution when it reads like no known name.', () => {
    expect(freshCheckFor('maria', fresh, { kind: 'distinct' })).toEqual({
      kind: 'fresh',
      name: 'maria',
    });
  });

  test('Tests that a fresh name gets the look-alike check when it reads like a known name.', () => {
    expect(
      freshCheckFor('rnaria', fresh, { kind: 'confusable', known: 'maria' }),
    ).toEqual({ kind: 'fresh-lookalike', name: 'rnaria', known: 'maria' });
  });

  test.each([{ kind: 'settled' as const }, { kind: 'unknown' as const }])(
    'Tests that the name gets no check when its age is $kind.',
    age => {
      expect(
        freshCheckFor('rnaria', age, { kind: 'confusable', known: 'maria' }),
      ).toEqual({ kind: 'none' });
    },
  );
});

describe('minutesSince', () => {
  test('Tests that the age reads in whole minutes when it is a minute or more.', () => {
    expect(minutesSince(0, 3 * 60_000 + 59_000)).toBe(3);
  });

  test('Tests that the age is absent under a minute or without a time.', () => {
    expect(minutesSince(0, 59_000)).toBeUndefined();
    expect(minutesSince(undefined, 10 * 60_000)).toBeUndefined();
  });
});
