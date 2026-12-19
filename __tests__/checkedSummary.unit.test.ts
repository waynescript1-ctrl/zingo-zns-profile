import { checkedSummary } from '@app/uris/checkedSummary';
import { qrLabelClaim } from '@app/uris/qrLabel';
import type { ZnsCheck } from '@app/uris/recheckZnsContact';
import type { ZnsPinCheck } from '@app/uris/znsPin';

const NOW = 1_800_000_000_000;
const none: ZnsCheck = { kind: 'none' };
const unpinned: ZnsPinCheck = { kind: 'unpinned' };
const base = {
  alias: '',
  contactName: false,
  znsCheck: none,
  znsPin: unpinned,
  pinForgotten: false,
  now: NOW,
};

describe('checkedSummary', () => {
  test('Tests that there is no summary when neither a name nor a request label was involved', () => {
    expect(checkedSummary(base)).toBeUndefined();
    expect(
      checkedSummary({ ...base, label: { check: { kind: 'none' } } }),
    ).toBeUndefined();
  });

  test('Tests that a typed name answered over Nym just now reads fresh with its pin', () => {
    expect(
      checkedSummary({
        ...base,
        alias: 'aaron.zec',
        nameRoute: 'nym',
        znsPin: { kind: 'same' },
      }),
    ).toEqual({
      name: 'aaron.zec',
      source: 'typed',
      route: 'nym',
      answer: { kind: 'fresh' },
      pin: 'same',
    });
  });

  test('Tests that a typed name reads its registration age as unknown when the chain tip was unknown. Other names carry no age field.', () => {
    expect(
      checkedSummary({
        ...base,
        alias: 'aaron.zec',
        nameRoute: 'nym',
        ageUnknown: true,
      })?.age,
    ).toBe('unknown');
    expect(
      checkedSummary({ ...base, alias: 'aaron.zec', nameRoute: 'nym' }),
    ).not.toHaveProperty('age');
  });

  test('Tests that a cached answer of a saved contact reads its age in minutes', () => {
    const summary = checkedSummary({
      ...base,
      alias: 'aaron.zec',
      contactName: true,
      nameRoute: 'clearnet',
      nameAt: NOW - 7 * 60_000,
    });
    expect(summary?.source).toBe('contact');
    expect(summary?.route).toBe('clearnet');
    expect(summary?.answer).toEqual({ kind: 'minutes', n: 7 });
    expect(summary?.pin).toBe('first');
  });

  test('Tests that a name lookup without an answer never reads as answered when the resolver did not answer', () => {
    const summary = checkedSummary({
      ...base,
      alias: 'aaron.zec',
      znsCheck: { kind: 'unchecked', alias: 'aaron.zec' },
      nameRoute: 'clearnet',
    });
    expect(summary?.answer).toEqual({ kind: 'none' });
    expect(checkedSummary({ ...base, alias: 'aaron.zec' })?.route).toBe(
      'not-asked',
    );
  });

  test('Tests that a forgotten pin reads forgotten whatever the pin check said', () => {
    expect(
      checkedSummary({
        ...base,
        alias: 'aaron.zec',
        znsPin: { kind: 'changed', name: 'aaron' },
        pinForgotten: true,
      })?.pin,
    ).toBe('forgotten');
  });

  test('Tests that a request label carries its check, route and answer time and no pin', () => {
    expect(
      checkedSummary({
        ...base,
        label: {
          check: { kind: 'mismatch', alias: 'aaron.zec' },
          route: 'clearnet',
          at: NOW - 2 * 60_000,
        },
      }),
    ).toEqual({
      name: 'aaron.zec',
      source: 'request',
      route: 'clearnet',
      answer: { kind: 'minutes', n: 2 },
      label: 'mismatch',
    });
  });

  test('Tests that an unchecked or unreachable label reads no answer when the name service gave none', () => {
    for (const kind of ['unchecked', 'unreachable', 'checking'] as const) {
      const summary = checkedSummary({
        ...base,
        label: { check: { kind, alias: 'aaron.zec' }, at: NOW },
      });
      expect(summary?.answer).toEqual({ kind: 'none' });
      expect(summary?.label).toBe(kind === 'checking' ? 'unchecked' : kind);
    }
  });

  test('Tests that a look-alike label reads not asked even when a route is given', () => {
    const summary = checkedSummary({
      ...base,
      label: {
        check: { kind: 'lookalike', label: '\u0430aron.zec' },
        route: 'nym',
      },
    });
    expect(summary?.route).toBe('not-asked');
    expect(summary?.name).toBe('\u0430aron.zec');
  });

  test('Tests that a look-alike label writes its hidden characters as code points when it carries a direction override. The raw override would turn the Review row and the copied report around.', () => {
    const summary = checkedSummary({
      ...base,
      label: { check: { kind: 'lookalike', label: 'aaron\u202Ecez.zec' } },
    });
    expect(summary?.name).toBe('aaron[U+202E]cez.zec');
  });

  test('Tests that a look-alike label adds no line to the check report when it hides a line break. The break is written as a code point.', () => {
    const claim = qrLabelClaim('aaron\nsaved.zec');
    expect(claim.kind).toBe('lookalike');
    const label = claim.kind === 'lookalike' ? claim.label : '';
    const summary = checkedSummary({
      ...base,
      label: { check: { kind: 'lookalike', label } },
    });
    expect(summary?.name).toBe('aaron[U+000A]saved.zec');
  });

  test('Tests that a name wins over a request label when the payment was resolved from a name', () => {
    expect(
      checkedSummary({
        ...base,
        alias: 'aaron.zec',
        nameRoute: 'nym',
        label: { check: { kind: 'match', alias: 'aaron.zec' } },
      })?.source,
    ).toBe('typed');
  });
});
