import {
  aq1BadgeFor,
  aq1DonorOf,
  aq1HintFor,
  aq1TagFor,
  parseAq1Memo,
} from '@app/utils/aq1Memo';
import vectors from '../__mocks__/dataMocks/aq1MemoVectors.json';

type Vector = {
  memo: string;
  kind: string;
  slug?: string;
  code?: string;
  proposal?: number;
  choice?: string;
  level?: number;
  key?: string;
  text?: string;
};

const expected = (v: Vector) => {
  switch (v.kind) {
    case 'donation':
      return { kind: v.kind, slug: v.slug, code: v.code, note: v.text };
    case 'spend':
      return v.proposal === undefined
        ? { kind: v.kind, slug: v.slug, receipt: v.text }
        : {
            kind: v.kind,
            slug: v.slug,
            proposal: v.proposal,
            receipt: v.text,
          };
    case 'vote':
      return {
        kind: v.kind,
        slug: v.slug,
        proposal: v.proposal,
        code: v.code,
        choice: v.choice,
        level: v.level,
        key: v.key,
      };
    case 'anchor':
      return {
        kind: v.kind,
        slug: v.slug,
        proposal: v.proposal,
        digest: v.text,
      };
    default:
      return { kind: v.kind };
  }
};

const vote = 'AQ1|baspana-almaty|VOTE|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HWA';
const replyTo = '\nReply to: \nu1abc';

/** A slug with a line break, which the ledger's Python `$` lets through and the wallet refuses. */
const NEWLINE_SLUG = /\n/;

describe('parseAq1Memo', () => {
  test.each(
    (vectors as Vector[]).filter(v => !NEWLINE_SLUG.test(v.slug ?? '')),
  )(
    'Tests that the reader gives the result of the fund ledger for %j. The vectors come from the AQ1 draft and from core/memo.py.',
    v => {
      expect(parseAq1Memo(v.memo)).toEqual(expected(v));
    },
  );

  test('Tests that a memo reads as foreign when its slug ends in a line break. The fund ledger accepts AQ1|fund\\n|… and the wallet shows no tag for it.', () => {
    expect(parseAq1Memo('AQ1|fund\n|7KQ2M9XD|')).toEqual({ kind: 'foreign' });
    expect(parseAq1Memo('AQ1|fund|7KQ2M9XD|').kind).toBe('donation');
  });
});

describe('aq1HintFor', () => {
  test('Tests that no hint shows when the memo is a well-formed AQ1 memo', () => {
    expect(aq1HintFor(vote, vote)).toBe('none');
    expect(
      aq1HintFor(
        'AQ1|baspana-almaty|7KQ2M9XD|hi',
        'AQ1|baspana-almaty|7KQ2M9XD|hi',
      ),
    ).toBe('none');
  });

  test('Tests that no hint shows when the memo does not start with AQ1|', () => {
    for (const memo of ['', 'Thanks for the coffee', 'AQ1 rocks', 'xAQ1|a|b']) {
      expect(aq1HintFor(memo, memo)).toBe('none');
    }
  });

  test('Tests that the malformed hint shows when an AQ1 memo breaks the format. The cases are a bad donor code, a bad vote choice and a slug with an underscore.', () => {
    for (const memo of [
      'AQ1|baspana-almaty|7KQ2M9XDZ|x',
      'aq1 | baspana-almaty | VOTE | P1 | 05VA0QHP | maybe | 0.7NS9NANXQWWV3HWA',
      'AQ1|Baspana_Almaty|7KQ2M9XD|',
    ]) {
      expect(aq1HintFor(memo, memo)).toBe('malformed');
    }
  });

  test('Tests that the reply-to hint shows when only the memo with the reply-to address breaks the format', () => {
    expect(aq1HintFor(vote, vote + replyTo)).toBe('reply-to');
  });

  test('Tests that no hint shows when the reply-to address joins a donation note', () => {
    const memo = 'AQ1|baspana-almaty|7KQ2M9XD|hi';
    expect(aq1HintFor(memo, memo + replyTo)).toBe('none');
  });
});

const donation = 'AQ1|baspana-almaty|7KQ2M9XD|hi';
const spend = 'AQ1|baspana-almaty|OUT|P3|invoice 42';
const anchor = `AQ1|baspana-almaty|PROP|P3|${'a'.repeat(64)}`;

describe('aq1BadgeFor', () => {
  test('Tests that an incoming donation or vote gets its badge with the slug and the donor code', () => {
    expect(aq1BadgeFor([donation], 'in')).toEqual({
      kind: 'donation',
      slug: 'baspana-almaty',
      code: '7KQ2M9XD',
    });
    expect(aq1BadgeFor([vote], 'in')).toEqual({
      kind: 'vote',
      slug: 'baspana-almaty',
      code: '05VA0QHP',
    });
  });

  test('Tests that an outgoing spend or anchor gets its badge with the slug and the proposal', () => {
    expect(aq1BadgeFor([spend], 'out')).toEqual({
      kind: 'spend',
      slug: 'baspana-almaty',
      proposal: 3,
    });
    expect(aq1BadgeFor(['AQ1|baspana-almaty|OUT|rent'], 'out')).toEqual({
      kind: 'spend',
      slug: 'baspana-almaty',
    });
    expect(aq1BadgeFor([anchor], 'out')).toEqual({
      kind: 'anchor',
      slug: 'baspana-almaty',
      proposal: 3,
    });
  });

  test('Tests that an entry in the wrong direction gets no badge. The fund counts donations and votes only when they arrive, spends and anchors only when they leave.', () => {
    expect(aq1BadgeFor([donation], 'out')).toEqual({ kind: 'none' });
    expect(aq1BadgeFor([vote], 'out')).toEqual({ kind: 'none' });
    expect(aq1BadgeFor([spend], 'in')).toEqual({ kind: 'none' });
    expect(aq1BadgeFor([anchor], 'in')).toEqual({ kind: 'none' });
  });

  test('Tests that a plain, empty or foreign memo gets no badge', () => {
    for (const memo of [
      'Thanks for the coffee',
      '',
      'AQ1|a|b',
      vote + replyTo,
    ]) {
      expect(aq1BadgeFor([memo], 'in')).toEqual({ kind: 'none' });
    }
    expect(aq1BadgeFor([], 'in')).toEqual({ kind: 'none' });
  });

  test('Tests that a received memo gets no badge when its slug or donor code holds a look-alike letter, a bidi override or a zero-width space. A sender cannot put a spoofed campaign into History.', () => {
    for (const memo of [
      'AQ1|b\u0430spana-almaty|7KQ2M9XD|hi',
      'AQ1|\u202Ebaspana-almaty|7KQ2M9XD|hi',
      'AQ1|baspana\u200B-almaty|7KQ2M9XD|hi',
      'AQ1|baspana-almaty|7KQ2M9X\u0414|hi',
    ]) {
      expect(aq1BadgeFor([memo], 'in')).toEqual({ kind: 'none' });
    }
  });

  test('Tests that each memo of a transfer is read on its own. A transfer with one plain note and one donation note gets the donation badge.', () => {
    expect(aq1BadgeFor(['hello', donation], 'in').kind).toBe('donation');
  });
});

describe('aq1DonorOf', () => {
  test('Tests that a sent donation or vote gives its kind and donor code', () => {
    expect(aq1DonorOf(donation + replyTo)).toEqual({
      kind: 'donation',
      slug: 'baspana-almaty',
      code: '7KQ2M9XD',
    });
    expect(aq1DonorOf(vote).kind).toBe('vote');
  });

  test('Tests that a spend, an anchor, a foreign or a plain memo gives no donor code. A vote that the reply-to address breaks is foreign.', () => {
    for (const memo of [spend, anchor, vote + replyTo, 'hello', '']) {
      expect(aq1DonorOf(memo)).toEqual({ kind: 'none' });
    }
  });
});

describe('aq1TagFor', () => {
  test('Tests that a sent donation or vote gets the own tag with the slug and the donor code', () => {
    expect(aq1TagFor([donation + replyTo], 'out')).toEqual({
      kind: 'own-donation',
      slug: 'baspana-almaty',
      code: '7KQ2M9XD',
    });
    expect(aq1TagFor([vote], 'out')).toEqual({
      kind: 'own-vote',
      slug: 'baspana-almaty',
      code: '05VA0QHP',
    });
  });

  test('Tests that the counted entry wins over the own tag. A received donation stays a donation, a sent spend stays a spend.', () => {
    expect(aq1TagFor([donation], 'in').kind).toBe('donation');
    expect(aq1TagFor([donation, spend], 'out').kind).toBe('spend');
  });

  test('Tests that a received spend, a plain memo and a vote broken by the reply-to address get no tag', () => {
    expect(aq1TagFor([spend], 'in')).toEqual({ kind: 'none' });
    expect(aq1TagFor(['thanks'], 'out')).toEqual({ kind: 'none' });
    expect(aq1TagFor([vote + replyTo], 'out')).toEqual({ kind: 'none' });
  });
});

test.each([
  ['AQ1|baspana|PROP|P0|' + 'a'.repeat(64), 'a proposal number of zero'],
  ['AQ1|baspana|PROP|Px|' + 'a'.repeat(64), 'a proposal without a number'],
])('Tests that %j reads as foreign when the anchor has %s', memo => {
  expect(parseAq1Memo(memo).kind).toBe('foreign');
});

describe('shop invoices', () => {
  const INVOICE = 'AQ1|dukeni-almaty|E7G2V9F5|#8 300 KZT';

  test('Tests that a donation memo whose note is an order and a tenge amount reads as a shop invoice when it is sent or received. The ledger parse stays a donation.', () => {
    const invoice = {
      kind: 'invoice',
      slug: 'dukeni-almaty',
      code: 'E7G2V9F5',
      order: 8,
      amount: '300',
    };
    expect(parseAq1Memo(INVOICE).kind).toBe('donation');
    expect(aq1DonorOf(INVOICE)).toEqual(invoice);
    expect(aq1BadgeFor([INVOICE], 'in')).toEqual(invoice);
    expect(aq1TagFor([INVOICE], 'out')).toEqual({
      ...invoice,
      kind: 'own-invoice',
    });
    expect(aq1DonorOf('AQ1|dukeni-almaty|7KQ2M9XD|#42 1250.5 KZT')).toEqual({
      kind: 'invoice',
      slug: 'dukeni-almaty',
      code: '7KQ2M9XD',
      order: 42,
      amount: '1250.5',
    });
  });

  test.each([
    'AQ1|baspana-almaty|7KQ2M9XD|hi',
    'AQ1|dukeni-almaty|E7G2V9F5|#8 300 KZT thanks',
    'AQ1|dukeni-almaty|E7G2V9F5|#0 300 KZT',
    'AQ1|dukeni-almaty|E7G2V9F5|#8 300.123 KZT',
    'AQ1|dukeni-almaty|E7G2V9F5|#8 300 USD',
    'AQ1|dukeni-almaty|E7G2V9F5|order #8 300 KZT',
  ])(
    'Tests that %j stays a donation when its note is not exactly an order and a tenge amount',
    memo => {
      expect(aq1DonorOf(memo).kind).toBe('donation');
    },
  );
});
