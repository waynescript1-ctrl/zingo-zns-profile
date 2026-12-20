const mockWalletId = jest.fn(async (): Promise<string> => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { ZNS } from 'zcashname-sdk';
import {
  ChainNameEnum,
  ValueTransferKindEnum,
  ValueTransferType,
} from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import {
  clearZnsCache,
  resolveZnsName,
  znsAnsweredAt,
} from '@app/uris/resolveZnsName';
import { clearRegistry, setLocalRegistry } from '@app/uris/znsRegistry';
import { paidHistory } from '@app/uris/paidHistory';
import { pinCheckFor } from '@app/uris/znsPin';
import { readZnsPins, pinZnsAddress } from '@app/services/ZnsPinImpl';
import { readAllZnsSent, recordZnsSent } from '@app/services/ZnsSentImpl';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';

const FIRST = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const SECOND = 'u1lllllllllllllllllllllllllllllllllllllllllllllllllllllllll';
const main = ChainNameEnum.mainChainName;
const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 11, 14, 9);

/** What ZNS holds for aaron: FIRST until day 5, then a new registration at SECOND. */
let holder = { address: FIRST, txid: 'b'.repeat(64), height: 3_100_000 };

const indexer = (requestBody: string): string => {
  const { method, params } = JSON.parse(requestBody);
  const registry = [
    {
      name: 'aaron',
      address: holder.address,
      txid: holder.txid,
      height: holder.height,
      last_action: 'claim',
    },
  ];
  const result =
    method === 'resolve' && params.query === ''
      ? registry.slice(params.offset, params.offset + params.limit)
      : method === 'resolve'
        ? (registry.find(r => r.name === params.query) ?? null)
        : { events: [] };
  return JSON.stringify({ jsonrpc: '2.0', id: 1, result });
};

const fetchMock = jest.fn(async (_url: string, init: { body: string }) => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  headers: { get: () => 'application/json' },
  text: async () => indexer(init.body),
  json: async () => JSON.parse(indexer(init.body)),
}));
const realFetch = global.fetch;
const storage = AsyncStorage as unknown as Record<string, jest.Mock>;
const disk = new Map<string, string>();
let sdkName: jest.SpyInstance;

/** Every request to the indexer so far, by name or for the registry. */
const asks = () => fetchMock.mock.calls.length + sdkName.mock.calls.length;

/** A sent payment of 0.1 ZEC to `address` on History. */
const sentTo = (txid: string, address: string): ValueTransferType => ({
  ...mockValueTransfers[0],
  kind: ValueTransferKindEnum.Sent,
  txid,
  time: Date.now() / 1000,
  address,
  amount: 0.1,
  memos: [],
});

/** What Send and the review show for aaron.zec on the current day. */
const review = async (history: ValueTransferType[]) => {
  const found = await resolveZnsName('aaron.zec', main);
  if (!found.ok) {
    throw new Error(`aaron.zec was not found: ${found.reason}`);
  }
  return {
    address: found.address,
    registration: found.registration,
    paid: paidHistory('aaron', found.address, await readAllZnsSent(), history),
    pin: pinCheckFor(
      await readZnsPins(),
      'aaron',
      found.address,
      found.registration,
    ),
  };
};

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
  setLocalRegistry(false);
});

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(START);
  jest.clearAllMocks();
  disk.clear();
  storage.getItem.mockImplementation(async (k: string) => disk.get(k) ?? null);
  storage.setItem.mockImplementation(async (k: string, v: string) => {
    disk.set(k, v);
  });
  holder = { address: FIRST, txid: 'b'.repeat(64), height: 3_100_000 };
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName').mockImplementation(
    async () =>
      ({
        name: 'aaron',
        address: holder.address,
        txid: holder.txid,
        height: holder.height,
        lastAction: 'claim',
      }) as never,
  );
  clearZnsCache();
  clearRegistry();
  setLookupTransports();
  setPrivateLookups(false);
});

afterEach(() => {
  jest.useRealTimers();
});

describe.each([
  ['the indexer', false],
  ['Match names locally', true],
])('One week of payments to aaron.zec through %s', (_how, local) => {
  test('Tests that the cached answer, the paid-before line and the pin agree every day for seven days when aaron.zec gets a new registration at a new address on day 5', async () => {
    setLocalRegistry(local);
    const history: ValueTransferType[] = [];
    const days: string[] = [];
    for (let day = 1; day <= 7; day += 1) {
      jest.setSystemTime(START + (day - 1) * DAY);
      if (day === 5) {
        holder = { address: SECOND, txid: 'c'.repeat(64), height: 3_107_000 };
      }
      const asked = asks();
      const seen = await review(history);
      expect(asks()).toBeGreaterThan(asked);
      expect(znsAnsweredAt('aaron.zec', main)).toBe(Date.now());

      jest.setSystemTime(Date.now() + 4 * 60 * 1000);
      const cached = asks();
      expect(await review(history)).toEqual(seen);
      expect(asks()).toBe(cached);

      days.push(
        `${seen.address === FIRST ? 'first' : 'second'} ${seen.paid.kind}${
          seen.paid.kind === 'same' ? seen.paid.count : ''
        } ${seen.pin.kind}${
          seen.pin.kind === 'reregistered' && seen.pin.moved ? ' moved' : ''
        }`,
      );

      const txid = String(day).repeat(64);
      history.push(sentTo(txid, seen.address));
      await recordZnsSent([txid], {
        name: 'aaron',
        route: 'clearnet',
        at: Date.now(),
      });
      await pinZnsAddress('aaron', seen.address, seen.registration);
    }
    expect(days).toEqual([
      'first never unpinned',
      'first same1 same',
      'first same2 same',
      'first same3 same',
      'second other reregistered moved',
      'second other same',
      'second other same',
    ]);
  });
});
