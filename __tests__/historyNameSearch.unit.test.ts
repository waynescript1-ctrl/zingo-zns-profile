import { ChainNameEnum } from '@app/AppState';
import {
  historyNameMatches,
  historyNameQuery,
} from '@app/uris/historyNameSearch';
import { historyNameMatch } from '@app/uris/znsName';
import {
  clearHistoryNames,
  historyNamesVersion,
  rememberHistoryName,
} from '@app/uris/reverseZns';

const main = ChainNameEnum.mainChainName;
const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';

beforeEach(() => clearHistoryNames());

test('Tests that the query drops invisible edges, case and the suffix when the user types a full name', () => {
  expect(historyNameQuery('\u200bAlice\uff0eZCASH ')).toBe('alice');
  expect(historyNameQuery('bob.zec')).toBe('bob');
  expect(historyNameQuery('')).toBe('');
});

test('Tests that a payment matches only by a name already kept in memory when the user searches', () => {
  expect(historyNameMatches(main, PAID, 'ali')).toBe(false);
  rememberHistoryName(main, PAID, { kind: 'named', name: 'alice' });
  expect(historyNameMatches(main, PAID, 'ali')).toBe(true);
  expect(historyNameMatches(main, PAID, 'bob')).toBe(false);
  rememberHistoryName(main, PAID, { kind: 'several' });
  expect(historyNameMatches(main, PAID, '')).toBe(false);
});

test('Tests that the names version changes when a name is kept and when the names are cleared', () => {
  const start = historyNamesVersion();
  rememberHistoryName(main, PAID, { kind: 'named', name: 'alice' });
  const kept = historyNamesVersion();
  expect(kept).not.toBe(start);
  clearHistoryNames();
  expect(historyNamesVersion()).not.toBe(kept);
});

test('Tests that historyNameMatch finds where the query sits in a name when the case differs. The query is already lowercase.', () => {
  expect(historyNameMatch('Alice', 'lic')).toEqual({ start: 1, end: 4 });
  expect(historyNameMatch('alice', 'alice')).toEqual({ start: 0, end: 5 });
});

test('Tests that historyNameMatch gives nothing when the query is empty or absent from the name', () => {
  expect(historyNameMatch('alice', '')).toBeUndefined();
  expect(historyNameMatch('alice', 'bob')).toBeUndefined();
});
