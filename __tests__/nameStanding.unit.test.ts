import {
  BLOCKS_PER_DAY,
  membershipOf,
  nameStanding,
  tierOf,
} from '@app/uris/nameStanding';

const reg = (height: number) => ({ txid: 'ab'.repeat(32), height });
const TIP = 3_000_000;

describe('nameStanding', () => {
  test('Tests that the tier follows the registration age in blocks of 75 seconds.', () => {
    expect(tierOf(undefined)).toBe('unknown');
    expect(tierOf(0)).toBe('day');
    expect(tierOf(BLOCKS_PER_DAY)).toBe('week');
    expect(tierOf(30 * BLOCKS_PER_DAY)).toBe('month');
    expect(tierOf(365 * BLOCKS_PER_DAY)).toBe('year');
  });

  test('Tests that the standing lists each fact with its source when every input is present.', () => {
    expect(
      nameStanding({
        registration: reg(TIP - 40 * BLOCKS_PER_DAY),
        tip: TIP,
        paid: { kind: 'same', count: 3 },
        zcashMeVerified: true,
      }),
    ).toEqual({
      days: 40,
      tier: 'month',
      evidence: [
        { what: 'registration', txid: 'ab'.repeat(32), height: TIP - 40 * BLOCKS_PER_DAY, source: 'indexer' },
        { what: 'paid-before', count: 3, source: 'phone' },
        { what: 'zcashme-verified', source: 'zcash.me' },
      ],
    });
  });

  test('Tests that the standing has no age when the tip is unusable or the registration is unknown.', () => {
    expect(nameStanding({ registration: reg(10), tip: 0 })).toEqual({
      tier: 'unknown',
      evidence: [{ what: 'registration', txid: 'ab'.repeat(32), height: 10, source: 'indexer' }],
    });
    expect(nameStanding({ tip: TIP })).toEqual({ tier: 'unknown', evidence: [] });
  });

  test('Tests that a changed holder shows when the wallet paid the name at another address before.', () => {
    expect(nameStanding({ tip: TIP, paid: { kind: 'other' } }).evidence).toEqual([
      { what: 'holder-changed', source: 'phone' },
    ]);
  });

  test('Tests that a registration above the tip counts as zero days old.', () => {
    expect(nameStanding({ registration: reg(TIP + 5), tip: TIP })).toMatchObject({ days: 0, tier: 'day' });
  });

  test('Tests that membership follows the cutoff height and the minimum age of the current registration.', () => {
    const rule = { maxHeight: 2_900_000, minBlocks: 7 * BLOCKS_PER_DAY };
    expect(membershipOf(reg(2_800_000), TIP, rule)).toEqual({ kind: 'member', height: 2_800_000 });
    expect(membershipOf(reg(2_950_000), TIP, rule)).toEqual({ kind: 'outside', why: 'registered-after' });
    expect(membershipOf(reg(TIP - 10), TIP, { minBlocks: 100 })).toEqual({ kind: 'outside', why: 'too-new' });
    expect(membershipOf(reg(10), -1, { minBlocks: 1 })).toEqual({ kind: 'outside', why: 'no-tip' });
    expect(membershipOf(undefined, TIP, {})).toEqual({ kind: 'outside', why: 'no-registration' });
  });
});
