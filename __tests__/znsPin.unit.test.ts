import { pinCheckFor, pinFingerprint, pinOf } from '@app/uris/znsPin';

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
    const pins = { pepe: pinOf('u1pay') };
    expect(pinCheckFor(pins, 'pepe', 'u1pay')).toEqual({ kind: 'same' });
  });

  test('Tests that a payment to another address reads as changed with the name', () => {
    const pins = { pepe: pinOf('u1pay') };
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

  const first = { txid: 'a'.repeat(64), height: 10 };
  const again = { txid: 'c'.repeat(64), height: 20 };

  test('Tests that a name reads as registered again when the registration differs and the address is the same', () => {
    const pins = { pepe: pinOf('u1pay', first) };
    expect(pinCheckFor(pins, 'pepe', 'u1pay', again)).toEqual({
      kind: 'reregistered',
      name: 'pepe',
      moved: false,
    });
  });

  test('Tests that a name reads as registered again and moved when the registration and the address differ', () => {
    const pins = { pepe: pinOf('u1pay', first) };
    expect(pinCheckFor(pins, 'pepe', 'u1new', again)).toEqual({
      kind: 'reregistered',
      name: 'pepe',
      moved: true,
    });
  });

  test('Tests that a name reads as unread when the pin holds a registration and the lookup could not read one', () => {
    const pins = { pepe: pinOf('u1pay', first) };
    expect(pinCheckFor(pins, 'pepe', 'u1pay', undefined, true)).toEqual({
      kind: 'unread',
      name: 'pepe',
      moved: false,
    });
    expect(pinCheckFor(pins, 'pepe', 'u1new', undefined, true)).toEqual({
      kind: 'unread',
      name: 'pepe',
      moved: true,
    });
  });

  test('Tests that an unread registration reads by the address alone when the pin holds no registration', () => {
    const pins = { pepe: pinOf('u1pay') };
    expect(pinCheckFor(pins, 'pepe', 'u1pay', undefined, true)).toEqual({
      kind: 'same',
    });
  });

  test('Tests that the same registration reads as same or changed by the address alone', () => {
    const pins = { pepe: pinOf('u1pay', first) };
    expect(pinCheckFor(pins, 'pepe', 'u1pay', first)).toEqual({ kind: 'same' });
    expect(pinCheckFor(pins, 'pepe', 'u1new', first)).toEqual({
      kind: 'changed',
      name: 'pepe',
    });
  });

  test('Tests that no registration warning shows when either side lacks a registration. An old pin and a lookup without one both pass.', () => {
    expect(
      pinCheckFor({ pepe: pinOf('u1pay') }, 'pepe', 'u1pay', again),
    ).toEqual({ kind: 'same' });
    expect(
      pinCheckFor({ pepe: pinOf('u1pay', first) }, 'pepe', 'u1pay'),
    ).toEqual({ kind: 'same' });
  });

  test('Tests that an address that differs from the pinned one only by letter case reads as changed. The review asks for a tick and never passes it as the same address.', () => {
    expect(pinCheckFor({ pepe: pinOf('u1pay') }, 'pepe', 'U1PAY')).toEqual({
      kind: 'changed',
      name: 'pepe',
    });
  });
});
