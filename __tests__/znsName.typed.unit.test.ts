import {
  isSameZnsAlias,
  isZnsAlias,
  parseTypedName,
  znsName,
} from '@app/uris/znsName';
import { zcashMeUsername } from '@app/uris/zcashMeProfile';

const T_ADDRESS = 't1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU';
const U_ADDRESS =
  'u1alice7wq3r9h0m4ld8x2kfz6tq5n0yp3c8vj2s7g4e9ha6r1u5m3k8d2xq9f';

describe('a name typed or pasted in the recipient field', () => {
  test.each([
    ['pepe.zec', 'pepe.zec'],
    ['pepe.zcash', 'pepe.zcash'],
    ['Pepe.ZEC', 'pepe.zec'],
    ['PEPE.Zcash', 'pepe.zcash'],
    ['pepe', 'pepe.zec'],
    ['Maria', 'maria.zec'],
    ['  pepe.zec  ', 'pepe.zec'],
    ['\u00a0pepe.zec\u00a0', 'pepe.zec'],
    ['\u200bpepe.zec\u200b', 'pepe.zec'],
    ['\u2060\ufeffpepe.zec\u200c\u200d', 'pepe.zec'],
    ['pepe.zec\n', 'pepe.zec'],
    ['pepe\uff0ezec', 'pepe.zec'],
    ['pepe\u3002zec', 'pepe.zec'],
    ['pepe\uff61zcash', 'pepe.zcash'],
    ['pepe.zec.', 'pepe.zec'],
    ['tmax.zec', 'tmax.zec'],
    ['texas.zcash', 'texas.zcash'],
    ['u1tra.zec', 'u1tra.zec'],
    ['t3rry.zec', 't3rry.zec'],
    ['zsolt.zcash', 'zsolt.zcash'],
    ['utest.zec', 'utest.zec'],
    ['a'.repeat(62) + '.zec', 'a'.repeat(62) + '.zec'],
  ])(
    'Tests that %j is looked up as %j when it is typed in the recipient field',
    (text, alias) => {
      expect(parseTypedName(text)).toEqual({ kind: 'alias', alias });
    },
  );

  test.each([
    ['p\u0435pe.zec', 'Cyrillic е'],
    ['\u0430lice.zcash', 'Cyrillic а'],
    ['b\u043eb', 'Cyrillic о in a bare Latin name'],
    ['\u212Aelvin.zec', 'Kelvin sign'],
    ['\u0130stanbul.zec', 'dotted capital I'],
    ['\uff50\uff45\uff50\uff45.zec', 'full-width letters'],
    ['мария.zec', 'a Cyrillic name with the suffix'],
  ])(
    'Tests that %j is flagged and never looked up when it holds a %s',
    text => {
      expect(parseTypedName(text)).toEqual({ kind: 'lookalike' });
      expect(znsName(text)).toBeNull();
    },
  );

  test.each([
    ['', 'empty'],
    ['   ', 'blank'],
    [T_ADDRESS, 'a transparent address'],
    [T_ADDRESS.toLowerCase(), 'a lower-cased transparent address'],
    [U_ADDRESS, 'a unified address'],
    ['zcash:pepe.zec', 'a zcash: URI whose address is a name'],
    ['zcash:pepe.zec?amount=1', 'a zcash: URI with an amount'],
    ['ZCASH:pepe.zec', 'an upper-case zcash: URI'],
    ['pepe.zec.zec', 'two suffixes'],
    ['pepe..zec', 'an empty label'],
    ['pepe.zec..', 'two closing dots'],
    ['pe pe.zec', 'a space inside'],
    ['pe\u200bpe.zec', 'a zero-width space inside'],
    ['pepe.com', 'another suffix'],
    ['pepe_x.zec', 'an underscore'],
    ['pepe-x.zec', 'a hyphen'],
    ['a'.repeat(63) + '.zec', 'a 63-letter name'],
    ['a'.repeat(63), 'a 63-letter bare name'],
    ['a'.repeat(5000), 'very long input'],
    ['мария', 'a Cyrillic word, which may be a contact search'],
    ['t1', 'the prefix of a transparent address'],
    ['t1Rv4', 'the start of a transparent address'],
    ['t3rry', 'a bare word that starts like a P2SH address'],
    ['tm', 'the prefix of a testnet transparent address'],
    ['tmax', 'a bare word that starts like a testnet address'],
    ['tex1qx', 'the start of a TEX address'],
    ['TEXAS', 'a bare word that starts like a TEX address, in capitals'],
    ['u1', 'the prefix of a unified address'],
    ['u1tra', 'a bare word that starts like a unified address'],
    ['utest1abc', 'the start of a testnet unified address'],
    ['uregtest1abc', 'the start of a regtest unified address'],
    ['zs', 'the prefix of a Sapling address'],
    ['zs1q8', 'the start of a Sapling address'],
    ['ztestsapling1abc', 'the start of a testnet Sapling address'],
    ['zregtestsapling1abc', 'the start of a regtest Sapling address'],
    [U_ADDRESS.slice(0, 25), 'the first 25 characters of a unified address'],
    [
      U_ADDRESS.slice(0, 25).toUpperCase(),
      'the first 25 characters of a unified address in capitals, as a QR code gives it',
    ],
    ['alice@example.com', 'an e-mail address'],
  ])('Tests that %j is left alone when it is %s', text => {
    expect(parseTypedName(text)).toEqual({ kind: 'none' });
  });
});

describe('the registered name inside an alias', () => {
  test.each([
    ['Pepe.ZEC', 'pepe'],
    ['\u200bpepe.zcash\u00a0', 'pepe'],
    ['pepe\uff0ezec', 'pepe'],
    ['pepe.zec.', 'pepe'],
  ])('Tests that %j names %j when two aliases are compared', (text, name) => {
    expect(znsName(text)).toBe(name);
  });

  test('Tests that the Kelvin sign never lower-cases into a Latin k when a name is read', () => {
    expect(znsName('\u212Aelvin.zec')).toBeNull();
    expect(zcashMeUsername('\u212Aelvin.zec')).toBeUndefined();
  });
});

describe('two texts that name one registration', () => {
  test.each([
    ['pepe.zec', 'Pepe.ZCASH', true],
    ['pepe.zec', 'pepa.zec', false],
    ['pepe', 'pepe', false],
    ['', '', false],
    ['pepe.com', 'pepe.com', false],
  ])(
    'Tests that %j and %j name one registration: %s when the two are compared',
    (a, b, same) => {
      expect(isSameZnsAlias(a, b)).toBe(same);
    },
  );

  test.each([
    ['alice.zcash', true],
    ['alice.zec', true],
    ['alice', false],
    ['alice.com', false],
  ])(
    'Tests that %j reads as a ZNS alias: %s when it is checked',
    (text, alias) => {
      expect(isZnsAlias(text)).toBe(alias);
    },
  );
});
