import {
  qrLabelClaim,
  qrLabelNeedsTick,
  qrLabelVerdict,
} from '@app/uris/qrLabel';
import type { QrLabelCheck } from '@app/uris/qrLabel';

describe('qrLabelClaim', () => {
  test('Tests that a request with no label or a plain label claims no name.', () => {
    expect(qrLabelClaim(undefined)).toEqual({ kind: 'none' });
    expect(qrLabelClaim('')).toEqual({ kind: 'none' });
    expect(qrLabelClaim('Alice')).toEqual({ kind: 'none' });
    expect(qrLabelClaim('alice')).toEqual({ kind: 'none' });
    expect(qrLabelClaim('Coffee shop, table 4')).toEqual({ kind: 'none' });
  });

  test('Tests that a label ending in .zec or .zcash claims that name in lower case.', () => {
    expect(qrLabelClaim('Alice.ZEC')).toEqual({
      kind: 'name',
      alias: 'alice.zec',
    });
    expect(qrLabelClaim(' alice.zcash ')).toEqual({
      kind: 'name',
      alias: 'alice.zcash',
    });
  });

  test('Tests that a label with a letter from another alphabet claims a look-alike and no name to look up.', () => {
    expect(qrLabelClaim('\u0430lice.zec')).toEqual({
      kind: 'lookalike',
      label: '\u0430lice.zec',
    });
  });
});

describe('qrLabelClaim with hidden characters', () => {
  test.each([
    ['a zero-width space', 'alice\u200b.zec'],
    ['a right-to-left override', '\u202ealice.zec'],
    ['a combining mark', 'ali\u0301ce.zec'],
    ['a soft hyphen', 'al\u00adice.zcash'],
    ['a direction isolate after the suffix', 'alice.zec\u2067'],
    ['a combining mark on the suffix', 'alice.zec\u0335'],
  ])(
    'Tests that a label hiding %s in a name claims a look-alike and no name to look up.',
    (_case, label) => {
      expect(qrLabelClaim(label)).toEqual({ kind: 'lookalike', label });
    },
  );

  test('Tests that a plain label with a hidden character but no name still claims none.', () => {
    expect(qrLabelClaim('Coffee\u200b shop')).toEqual({ kind: 'none' });
    expect(qrLabelClaim('Shop for alice.zec')).toEqual({ kind: 'none' });
  });
});

describe('qrLabelVerdict', () => {
  test('Tests that the same address matches and another address does not.', () => {
    expect(
      qrLabelVerdict('alice.zec', { ok: true, address: 'u1a' }, 'u1a'),
    ).toEqual({ kind: 'match', alias: 'alice.zec' });
    expect(
      qrLabelVerdict('alice.zec', { ok: true, address: 'u1b' }, 'u1a'),
    ).toEqual({ kind: 'mismatch', alias: 'alice.zec' });
  });

  test('Tests that a name nobody holds, an unreachable service and a failed mixnet read as such, and a chain without ZNS reads as no check.', () => {
    expect(
      qrLabelVerdict('alice.zec', { ok: false, reason: 'not-found' }, 'u1a'),
    ).toEqual({ kind: 'nobody', alias: 'alice.zec' });
    expect(
      qrLabelVerdict('alice.zec', { ok: false, reason: 'network' }, 'u1a'),
    ).toEqual({ kind: 'unreachable', alias: 'alice.zec' });
    expect(
      qrLabelVerdict('alice.zec', { ok: false, reason: 'mixnet' }, 'u1a'),
    ).toEqual({ kind: 'unreachable', alias: 'alice.zec' });
    expect(
      qrLabelVerdict(
        'alice.zec',
        { ok: false, reason: 'unsupported-chain' },
        'u1a',
      ),
    ).toEqual({ kind: 'none' });
  });
});

describe('qrLabelNeedsTick', () => {
  test('Tests that only no claim and a match let the review open without the tick.', () => {
    expect(qrLabelNeedsTick({ kind: 'none' })).toBe(false);
    expect(qrLabelNeedsTick({ kind: 'match', alias: 'a.zec' })).toBe(false);
    const held: QrLabelCheck[] = [
      { kind: 'unchecked', alias: 'a.zec' },
      { kind: 'checking', alias: 'a.zec' },
      { kind: 'mismatch', alias: 'a.zec' },
      { kind: 'nobody', alias: 'a.zec' },
      { kind: 'unreachable', alias: 'a.zec' },
    ];
    for (const check of held) {
      expect(qrLabelNeedsTick(check)).toBe(true);
    }
    expect(qrLabelNeedsTick({ kind: 'lookalike', label: 'x' })).toBe(true);
  });
});
