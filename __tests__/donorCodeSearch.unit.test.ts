import {
  checkSymbolMismatch,
  donorCodeKey,
  matchesDonorCode,
  tagMatchesDonorQuery,
} from '@app/utils/donorCodeSearch';
import { parseAq1Memo } from '@app/utils/aq1Memo';
import vectors from '../__mocks__/dataMocks/aq1MemoVectors.json';
import search from '../__mocks__/dataMocks/donorSearchVectors.json';

type Vector = { memo: string; kind: string; code?: string };
type SearchCase = {
  query: string;
  kind: 'match' | 'none' | 'mismatch';
  normalized: string | null;
  matches: string[];
};

/** The donor codes the fund's own parser read from the test vectors. */
const vectorCodes = Array.from(
  new Set(
    (vectors as Vector[])
      .filter(v => v.kind === 'donation' || v.kind === 'vote')
      .map(v => v.code as string),
  ),
);

const cases = search.cases as SearchCase[];

describe('donor search vectors', () => {
  test('Tests that the vectors search the donor codes of the AQ1 vectors when both files load. The Android fork reads the same file.', () => {
    expect(search.codes.every(code => vectorCodes.includes(code))).toBe(true);
    expect(cases.length).toBeGreaterThanOrEqual(40);
  });

  test.each(cases)(
    'Tests that the query $query reads as $kind when searched against the vector codes.',
    ({ query, kind, normalized, matches }) => {
      expect(donorCodeKey(query) ?? null).toBe(normalized);
      expect(checkSymbolMismatch(query)).toBe(kind === 'mismatch');
      expect(
        search.codes.filter(code => matchesDonorCode(code, query)),
      ).toEqual(matches);
      expect(matches.length > 0).toBe(kind === 'match');
    },
  );
});

describe('donorCodeKey', () => {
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
