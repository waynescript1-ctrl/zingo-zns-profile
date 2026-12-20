import {
  isTransparentAddress,
  paymentLeaks,
  profileRouteOf,
} from '@app/uris/paymentLeaks';

const UA = 'u1abcdefghijklmnopqrstuvwxyz0123456789';
const T = 't1abcdefghijklmnopqrstuvwxyz1234567';

describe('paymentLeaks', () => {
  test('Tests that nothing is listed when the payment goes to a shielded address and every lookup went over Nym', () => {
    expect(
      paymentLeaks({
        to: UA,
        memo: true,
        lookups: { name: 'nym', profile: 'nym' },
      }),
    ).toEqual([]);
    expect(paymentLeaks({ to: UA, memo: false, lookups: {} })).toEqual([]);
  });

  test('Tests that a transparent recipient is listed when the address starts with t. Mainnet, testnet and TEX addresses all count.', () => {
    for (const to of [T, 'tmXyz', 'tex1abc', 'textest1abc']) {
      expect(paymentLeaks({ to, memo: false, lookups: {} })).toEqual([
        'transparent',
      ]);
    }
  });

  test('Tests that the dropped memo is listed when the user wrote a memo for a transparent recipient', () => {
    expect(paymentLeaks({ to: T, memo: true, lookups: {} })).toEqual([
      'transparent',
      'memo-dropped',
    ]);
  });

  test('Tests that the name line is listed when the name lookup went over clearnet', () => {
    expect(
      paymentLeaks({ to: UA, memo: false, lookups: { name: 'clearnet' } }),
    ).toEqual(['name-clearnet']);
  });

  test('Tests that the profile line is listed when the Zcash.me lookup went over clearnet', () => {
    expect(
      paymentLeaks({
        to: UA,
        memo: false,
        lookups: { name: 'nym', profile: 'clearnet' },
      }),
    ).toEqual(['profile-clearnet']);
  });

  test('Tests that every line is listed in order when all four apply', () => {
    expect(
      paymentLeaks({
        to: T,
        memo: true,
        lookups: { name: 'clearnet', profile: 'clearnet' },
      }),
    ).toEqual([
      'transparent',
      'memo-dropped',
      'name-clearnet',
      'profile-clearnet',
    ]);
  });

  test('Tests that a unified address reads as shielded when it holds the letter t later on', () => {
    expect(isTransparentAddress('u1t')).toBe(false);
  });

  test.each([
    'TEX1QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ',
    'Tex1qqqqqqqqqqqqqqqqqqqqqq',
  ])(
    'Tests that a TEX address reads as transparent when a QR code gave it in capitals or mixed case. Input %s.',
    address => {
      expect(isTransparentAddress(address)).toBe(true);
      expect(paymentLeaks({ to: address, memo: false, lookups: {} })).toContain(
        'transparent',
      );
    },
  );
});

describe('profileRouteOf', () => {
  const profile = {
    username: 'alice',
    address: UA,
    addressVerified: true,
    links: [],
  };

  test('Tests that a profile reads as clearnet when it carries no via Nym mark', () => {
    expect(profileRouteOf({ kind: 'profile', profile }, 'nym')).toBe(
      'clearnet',
    );
    expect(
      profileRouteOf(
        { kind: 'profile', profile: { ...profile, via: 'nym' } },
        'clearnet',
      ),
    ).toBe('nym');
  });

  test('Tests that an answer without a profile reads as the route lookups take now. A mixnet failure reads as Nym.', () => {
    expect(profileRouteOf({ kind: 'not-found' }, 'clearnet')).toBe('clearnet');
    expect(profileRouteOf({ kind: 'network' }, 'nym')).toBe('nym');
    expect(profileRouteOf({ kind: 'mixnet' }, 'clearnet')).toBe('nym');
  });
});
