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
