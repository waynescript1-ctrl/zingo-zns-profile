const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { readFileSync } from 'fs';
import { join } from 'path';
import {
  aq1BadgeFor,
  aq1DonorOf,
  aq1HintFor,
  aq1TagFor,
  donorCode,
  parseAq1Memo,
} from '@app/utils/aq1Memo';
import vectors from '../__mocks__/dataMocks/aq1MemoVectors.json';

const fetchSpy = jest.fn();
const realFetch = global.fetch;

beforeAll(() => {
  global.fetch = fetchSpy;
});

afterAll(() => {
  global.fetch = realFetch;
});

test('Tests that the AQ1 parser sends no request when it reads every test vector in both directions.', () => {
  for (const { memo } of vectors) {
    parseAq1Memo(memo);
    donorCode(memo);
    aq1HintFor(memo, memo);
    aq1BadgeFor([memo], 'in');
    aq1BadgeFor([memo], 'out');
    aq1TagFor([memo], 'in');
    aq1TagFor([memo], 'out');
    aq1DonorOf(memo);
  }
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(mockMixnetHttp).not.toHaveBeenCalled();
});

test('Tests that the AQ1 module holds no import, require or fetch when its source is read. It reaches no network or store.', () => {
  const source = readFileSync(
    join(__dirname, '..', 'app', 'utils', 'aq1Memo.ts'),
    'utf8',
  );
  expect(source).not.toMatch(/^\s*import\s/m);
  expect(source).not.toMatch(/\brequire\(/);
  expect(source).not.toMatch(/\bfetch\(/);
});
