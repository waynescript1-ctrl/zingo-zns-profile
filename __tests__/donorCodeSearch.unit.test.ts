import {
  checkSymbolMismatch,
  donorCodeKey,
  matchesDonorCode,
  tagMatchesDonorQuery,
} from '@app/utils/donorCodeSearch';
import { parseAq1Memo } from '@app/utils/aq1Memo';
import vectors from '../__mocks__/dataMocks/aq1MemoVectors.json';

type Vector = { memo: string; kind: string; code?: string };

/** The donor codes the fund's own parser read from the test vectors. */
const vectorCodes = Array.from(
  new Set(
    (vectors as Vector[])
      .filter(v => v.kind === 'donation' || v.kind === 'vote')
      .map(v => v.code as string),
  ),
);

describe('donorCodeKey', () => {
  test.each([
    ['E90Q-WA2D-Q', 'E90QWA2D'],
    ['7KQ2-M9XD-F', '7KQ2M9XD'],
    ['7KQ2M9XDF', '7KQ2M9XD'],
    ['05VA-0QHP-Z', '05VA0QHP'],
    [' e90q wa2d q ', 'E90QWA2D'],
    ['e90q-wa2d', 'E90QWA2D'],
    ['E90Q\u2011WA2D\u2013Q', 'E90QWA2D'],
    ['E90Q\u2010WA2D\u2012Q', 'E90QWA2D'],
    ['E90Q\u2014WA2D\u2212Q', 'E90QWA2D'],
    ['7kq2\u00a0m9xd', '7KQ2M9XD'],
    ['7KQ2\tM9XD', '7KQ2M9XD'],
    ['E9OQ-WA2D', 'E90QWA2D'],
    ['o5va-oqhp-z', '05VA0QHP'],
    ['ILOO1100', '11001100'],
    ['iloo-1100', '11001100'],
    ['e90q-', 'E90Q'],
    ['7KQ2', '7KQ2'],
    ['M9XD', 'M9XD'],
    ['7KQ2M9', '7KQ2M9'],
    ['7KQ2M9XD', '7KQ2M9XD'],
  ])('Tests that %j names the donor code %j.', (query, key) => {
    expect(donorCodeKey(query)).toBe(key);
  });

  test.each([
    ['', 'nothing typed'],
    ['   ', 'only spaces'],
    ['E90', 'three characters'],
    ['E90Q-WA2D-Z', 'a wrong check symbol'],
    ['7KQ2M9XDZ', 'a wrong check symbol without dashes'],
    ['E90Q-WA2D-Q-1', 'ten characters'],
    ['for the shelter', 'words'],
    ['Мысықтарға', 'Kazakh words'],
    ['7KQU', 'a U, which only a check symbol may be'],
    ['7KQ2_M9XD', 'an underscore'],
    ['7KQ2\u2015M9XD', 'a horizontal bar, which the Android fork keeps too'],
  ])('Tests that %j names no donor code: %s.', query => {
    expect(donorCodeKey(query)).toBeUndefined();
  });

  test.each(vectorCodes)(
    'Tests that the code %s from the AQ1 vectors comes back from its receipt form.',
    code => {
      const memo = parseAq1Memo(`AQ1|fund|${code}|`);
      expect(memo.kind).toBe('donation');
      const receipt = `${code.slice(0, 4)}-${code.slice(4)}`;
      expect(donorCodeKey(receipt)).toBe(code);
      expect(donorCodeKey(receipt.toLowerCase())).toBe(code);
    },
  );
});

describe('checkSymbolMismatch', () => {
  test.each([
    ['E90Q-WA2D-Z', 'the receipt form'],
    ['e90qwa2dz', 'a digit in the query'],
    ['ABCD EFGH J', 'the receipt form without digits'],
    ['ABCD-EFGH-J', 'the receipt form with dashes'],
    ['7KQ2-M9XD-Z', 'a vector code with a wrong symbol'],
    ['7KQ2M9XD*', 'a symbol only a check symbol may be'],
    ['7kq2\u2013m9xd\u2013z', 'Unicode dashes'],
  ])('Tests that %j shows the hint: %s.', query => {
    expect(checkSymbolMismatch(query)).toBe(true);
  });

  test.each([
    ['E90Q-WA2D-Q', 'the matching check symbol'],
    ['7KQ2-M9XD-F', 'the matching check symbol of a vector code'],
    ['E90QWA2D', 'no check symbol'],
    ['E90Q', 'a group of four'],
    ['', 'nothing typed'],
    ['donations', 'a word of nine letters'],
    ['pre-school', 'a word of nine letters with a dash'],
    ['ABCDEFGHJ', 'nine letters without a digit or the receipt form'],
    ['7KQ2M9XD#', 'a last symbol no check symbol may be'],
    ['E90Q-WA2D-Q-1', 'ten characters'],
  ])('Tests that %j shows no hint: %s.', query => {
    expect(checkSymbolMismatch(query)).toBe(false);
  });

  test('Tests that a query never both names a code and shows the hint.', () => {
    const queries = [
      'E90Q-WA2D-Q',
      'E90Q-WA2D-Z',
      '7KQ2-M9XD-F',
      '7KQ2-M9XD-G',
      'ABCD EFGH J',
      'donations',
    ];
    for (const query of queries) {
      expect(
        donorCodeKey(query) !== undefined && checkSymbolMismatch(query),
      ).toBe(false);
    }
  });
});

describe('matchesDonorCode', () => {
  test.each([
    ['7KQ2M9XD', '', true, 'nothing typed keeps every code'],
    ['7KQ2M9XD', '7KQ2-M9XD-F', true, 'the receipt'],
    ['7KQ2M9XD', '7kq2 m9xd', true, 'case and space'],
    ['7KQ2M9XD', 'm9xd', true, 'the second group'],
    ['7KQ2M9XD', 'Q2M9', true, 'four characters inside the code'],
    ['7KQ2M9XD', 'KQ2', true, 'three characters inside the code, as typed'],
    ['11001100', 'ILOO', true, 'letters read as digits'],
    ['7KQ2M9XD', '7KQ2-M9XD-Z', false, 'a wrong check symbol'],
    ['7KQ2M9XD', '05VA-0QHP', false, 'another code'],
    [
      '05VA0QHP',
      'O5VA-OQHP-Z',
      true,
      'letters read as digits with the check symbol',
    ],
  ])('Tests that the code %s against %j matches: %s.', (code, query, hit) => {
    expect(matchesDonorCode(code, query)).toBe(hit);
  });
});

describe('tagMatchesDonorQuery', () => {
  const tags = {
    donation: { kind: 'donation', slug: 'baspana-almaty', code: '7KQ2M9XD' },
    vote: { kind: 'vote', slug: 'baspana-almaty', code: '05VA0QHP' },
    ownDonation: {
      kind: 'own-donation',
      slug: 'auyl-mektep',
      code: '05VA0QHP',
    },
    ownVote: { kind: 'own-vote', slug: 'auyl-mektep', code: '7KQ2M9XD' },
    spend: { kind: 'spend', slug: 'baspana-almaty', proposal: 1 },
    anchor: { kind: 'anchor', slug: 'baspana-almaty', proposal: 3 },
    none: { kind: 'none' },
  } as const;

  test.each([
    ['donation', '7KQ2-M9XD-F', true],
    ['vote', '05VA-0QHP', true],
    ['ownDonation', 'o5va oqhp z', true],
    ['ownVote', '7kq2', true],
    ['donation', '05VA', false],
    ['spend', '7KQ2', false],
    ['anchor', 'P3', false],
    ['none', '7KQ2', false],
    ['spend', '', true],
    ['anchor', '  ', true],
    ['donation', '', true],
  ] as const)(
    'Tests that a %s tag and the query %j match: %s.',
    (tag, query, hit) => {
      expect(tagMatchesDonorQuery(tags[tag], query)).toBe(hit);
    },
  );
});
