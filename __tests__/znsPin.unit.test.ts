import { pinCheckFor, pinFingerprint, pinsAfterPay } from '@app/uris/znsPin';

const profile = {
  username: 'pepe',
  address: 'u1pay',
  addressVerified: true,
  links: [],
};

describe('pinFingerprint', () => {
  test('Tests that the fingerprint is 32 hex digits of the SHA-256 of the address', () => {
    expect(pinFingerprint('abc')).toBe('ba7816bf8f01cfea414140de5dae2223');
  });

  test('Tests that two addresses get two fingerprints when they differ in one character', () => {
    expect(pinFingerprint('u1pay')).not.toBe(pinFingerprint('u1paz'));
  });
});

describe('pinCheckFor', () => {
  test('Tests that a name paid for the first time reads as unpinned', () => {
    expect(pinCheckFor({}, 'pepe', 'u1pay')).toEqual({ kind: 'unpinned' });
  });

  test('Tests that a payment to the pinned address reads as same', () => {
    const pins = { pepe: pinFingerprint('u1pay') };
    expect(pinCheckFor(pins, 'pepe', 'u1pay')).toEqual({ kind: 'same' });
  });

  test('Tests that a payment to another address reads as changed with the name', () => {
    const pins = { pepe: pinFingerprint('u1pay') };
    expect(pinCheckFor(pins, 'pepe', 'u1new')).toEqual({
      kind: 'changed',
      name: 'pepe',
    });
  });

  test('Tests that a name equal to an Object prototype key reads as unpinned', () => {
    for (const name of ['constructor', 'toString', '__proto__']) {
      expect(pinCheckFor({}, name, 'u1pay')).toEqual({ kind: 'unpinned' });
    }
  });
});

describe('pinsAfterPay', () => {
  test('Tests that a payment earns a pin when the Zcash.me profile held the payment address', () => {
    expect(pinsAfterPay({ kind: 'verified', profile })).toBe(true);
    expect(pinsAfterPay({ kind: 'unverified', profile })).toBe(true);
  });

  test('Tests that a payment earns no pin when Zcash.me listed another address, had no profile or gave no answer', () => {
    expect(pinsAfterPay({ kind: 'other-address', profile })).toBe(false);
    expect(pinsAfterPay({ kind: 'none' })).toBe(false);
    expect(pinsAfterPay({ kind: 'unchecked', name: 'pepe' })).toBe(false);
  });
});
