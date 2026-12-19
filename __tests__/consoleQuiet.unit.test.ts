import { leakedCalls } from '../__mocks__/consoleQuiet';

test('Tests that the console watch flags a call when it holds an address, a 64-digit hash, a name or a memo. Case does not matter.', () => {
  const calls = [
    'resolved u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq',
    'sent to t1abcdefghijklmnopqrstuvwxyz1234567',
    `registry ${'a'.repeat(64)}`,
    'lookup of Pepe.zec',
    'memo: Rent for May',
  ];
  expect(leakedCalls(calls, ['pepe', 'rent for may'])).toEqual(calls);
});

test('Tests that the console watch lets a call through when it holds no address, hash or listed text', () => {
  expect(
    leakedCalls(['sync stop before spend: timeout', 'tick'], ['pepe']),
  ).toEqual([]);
});
