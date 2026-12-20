import {
  isLookalikeName,
  lookalikeMessage,
  lookalikeReason,
} from '@app/uris/lookalikeReason';
import { parseTypedName } from '@app/uris/znsName';
import { qrLabelClaim } from '@app/uris/qrLabel';
import {
  checkRequestSignature,
  requestKeyFromSeed,
  requestSigBlocks,
  requestSigChip,
  signRequest,
} from '@app/uris/signedRequest';
import en from '@app/translations/en.json';

const words = en.send as Record<string, string>;
const t = (key: string) => words[key.replace(/^send\./, '')] ?? key;
const KEY = requestKeyFromSeed('abandon '.repeat(23) + 'art');
const ADDR = 'u1aliceaddressplaceholderforunittestsonly';

describe('look-alike names are blocked on the device', () => {
  test('a Cyrillic е in zеchariah.zec is named, with the Latin letter it imitates', () => {
    const reason = lookalikeReason('z\u0435chariah.zec');
    expect(reason).toEqual({
      kind: 'homoglyph',
      char: '\u0435',
      script: 'cyrillic',
      latin: 'e',
      mixed: ['latin', 'cyrillic'],
    });
    expect(lookalikeMessage(reason!, t)).toBe(
      "This name contains a Cyrillic '\u0435' that looks like Latin 'e'. It mixes alphabets: Latin + Cyrillic. Blocked on this phone, nothing was looked up.",
    );
    expect(parseTypedName('z\u0435chariah.zec').kind).toBe('lookalike');
  });

  test('a Cyrillic а is caught the same way', () => {
    expect(lookalikeReason('s\u0430ra.zec')).toMatchObject({
      kind: 'homoglyph',
      latin: 'a',
      script: 'cyrillic',
    });
  });

  test('a Greek omicron reads as a Greek letter that looks like o', () => {
    expect(lookalikeReason('b\u03bfb.zec')).toMatchObject({
      kind: 'homoglyph',
      script: 'greek',
      latin: 'o',
    });
  });

  test('full-width Latin letters are named with their plain letter', () => {
    expect(lookalikeReason('\uff41lice.zec')).toMatchObject({
      kind: 'fullwidth',
      char: '\uff41',
      latin: 'a',
    });
  });

  test.each([
    ['\u200b'],
    ['\u200c'],
    ['\u200d'],
    ['\ufeff'],
    ['\u202a'],
    ['\u202e'],
    ['\u2066'],
    ['\u2069'],
  ])(
    'a hidden character %j between the letters is named by code point and the name is blocked',
    hidden => {
      const typed = `zech${hidden}ariah.zec`;
      const reason = lookalikeReason(typed);
      expect(reason?.kind).toBe('hidden');
      expect(reason && 'code' in reason && reason.code).toBe(
        `U+${hidden.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`,
      );
      expect(parseTypedName(typed).kind).toBe('lookalike');
      expect(parseTypedName(`zech${hidden}ariah`).kind).toBe('lookalike');
    },
  );

  test('a letter of another script that looks like no Latin letter is still blocked', () => {
    expect(lookalikeReason('\u0436ora.zec')).toMatchObject({
      kind: 'foreign',
      script: 'cyrillic',
    });
  });

  test.each([['zechariah.zec'], ['alice.zcash'], ['bob-42'], ['  maria.zec ']])(
    'a plain Latin name %j passes',
    name => {
      expect(lookalikeReason(name)).toBeNull();
      expect(isLookalikeName(name)).toBe(false);
    },
  );

  test('an address with a hidden character is not read as a name', () => {
    expect(parseTypedName('u1abc\u200bdef').kind).toBe('none');
  });

  test('a request label with a look-alike name is flagged, not claimed', () => {
    expect(qrLabelClaim('z\u0435chariah.zec').kind).toBe('lookalike');
    expect(qrLabelClaim('zech\u200bariah.zec').kind).toBe('lookalike');
  });

  test('a signed request whose signed name holds a Cyrillic letter is blocked before any key check', () => {
    const real = signRequest(
      `zcash:${ADDR}?label=alice.zcash`,
      'alice.zcash',
      KEY,
    );
    const forged = real.replace(
      'v1.alice.zcash.',
      `v1.${encodeURIComponent('\u0430lice.zcash')}.`,
    );
    const sig = checkRequestSignature(forged, 'alice.zcash');
    expect(sig).toMatchObject({
      kind: 'lookalike',
      alias: '\u0430lice.zcash',
      reason: { kind: 'homoglyph', latin: 'a' },
    });
    const chip = requestSigChip(sig, { kind: 'match', alias: 'alice.zcash' });
    expect(requestSigBlocks(chip)).toBe(true);
  });

  test('blocking a look-alike name never calls fetch', () => {
    const realFetch = global.fetch;
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy;
    try {
      for (const name of [
        'z\u0435chariah.zec',
        'zech\u200bariah.zec',
        '\uff41lice.zec',
        'b\u03bfb',
      ]) {
        expect(parseTypedName(name).kind).toBe('lookalike');
        expect(lookalikeMessage(lookalikeReason(name)!, t)).toMatch(
          /Blocked on this phone/,
        );
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      global.fetch = realFetch;
    }
  });

  test('every language carries the look-alike strings', () => {
    const keys = [
      'lookalike-hidden',
      'lookalike-homoglyph',
      'lookalike-fullwidth',
      'lookalike-foreign',
      'lookalike-mixed',
      'lookalike-blocked',
      'script-cyrillic',
      'script-greek',
      'script-latin',
      'script-other',
    ];
    for (const lang of ['en', 'es', 'kk', 'pt', 'ru', 'tr']) {
      const send = require(`@app/translations/${lang}.json`).send;
      for (const key of keys) {
        expect(typeof send[key]).toBe('string');
      }
    }
  });
});
