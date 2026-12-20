const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearHistoryNames, reverseZnsName } from '@app/uris/reverseZns';
import {
  REGISTRY_MAX_PAGE_BYTES,
  clearRegistry,
  loadRegistry,
  setLocalRegistry,
} from '@app/uris/znsRegistry';
import { parseTypedName } from '@app/uris/znsName';
import { clearZcashMeCache, lookupZcashMe } from '@app/uris/zcashMeProfile';

const MARIA = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const MAIN = ChainNameEnum.mainChainName;
const TEN_MB = 10 * 1024 * 1024;

const rpc = (result: string) => `{"jsonrpc":"2.0","id":1,"result":${result}}`;
const padded = (result: string) =>
  rpc(result.replace(/}$/, `,"pad":"${'x'.repeat(TEN_MB)}"}`));
const nested = (depth: number) => '['.repeat(depth) + ']'.repeat(depth);

const record = `{"name":"maria","address":"${MARIA}","txid":"${'e'.repeat(64)}","height":3100000,"last_action":"claim"}`;
const profile = `{"username":"maria","zcash_address":"${MARIA}","verified":true}`;

/** The huge answers, and the deep one that fits under the page limit. */
const HUGE_ZNS = padded(record);
const HUGE_ZCASHME = padded(profile)
  .replace(/^.*"result":/, '')
  .slice(0, -1);
const HUGE_PAGE = padded(`[${record}]`.replace(/]$/, '') + '}').replace(
  /}$/,
  ']}',
);
const DEEP = nested(30_000);

/** What the native module hands back: the first 64 KB and one byte of the body. */
const cutByNative = (body: string) => body.slice(0, 64 * 1024 + 1);

let body = '';

const fetchMock = jest.fn(async () => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  headers: { get: () => 'application/json' },
  text: async () => body,
  json: async () => JSON.parse(body),
}));
const realFetch = global.fetch;

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
  setLocalRegistry(false);
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearZcashMeCache();
  clearHistoryNames();
  clearRegistry();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(false);
  body = '';
  mockMixnetHttp.mockImplementation(async () => ({
    kind: 'answered',
    status: 200,
    contentType: 'application/json',
    body: cutByNative(body),
  }));
});

/** Runs `work` and fails the test when it takes longer than three seconds. */
const quick = async <T>(work: () => Promise<T>): Promise<T> => {
  const start = Date.now();
  const result = await work();
  expect(Date.now() - start).toBeLessThan(3000);
  return result;
};

describe('Oversized and deeply nested answers', () => {
  test.each([
    ['a 10 MB answer cut by the native module', () => HUGE_ZNS],
    ['an answer nested 30,000 levels deep', () => rpc(DEEP)],
  ])(
    'Tests that a ZNS name lookup over Nym reports no answer when the indexer sends %s',
    async (_case, make) => {
      setPrivateLookups(true);
      body = make();
      await expect(
        quick(() => resolveZnsName('maria.zec', MAIN)),
      ).resolves.toEqual({ ok: false, reason: 'network' });
    },
  );

  test('Tests that a ZNS name lookup in the open reports no answer when the SDK hands back an answer nested 30,000 levels deep', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(JSON.parse(DEEP) as never);
    await expect(
      quick(() => resolveZnsName('maria.zec', MAIN)),
    ).resolves.toEqual({ ok: false, reason: 'network' });
  });

  test.each([
    ['in the open', false],
    ['over Nym', true],
  ])(
    'Tests that a Zcash.me lookup %s gives no profile when the server sends 10 MB',
    async (_route, nym) => {
      setPrivateLookups(nym);
      body = HUGE_ZCASHME;
      const found = await quick(() => lookupZcashMe('maria'));
      expect(found.kind).toBe('network');
    },
  );

  test.each([false, true])(
    'Tests that a Zcash.me lookup gives no profile when the server sends JSON nested 30,000 levels deep. Nym on: %s.',
    async nym => {
      setPrivateLookups(nym);
      body = DEEP;
      const found = await quick(() => lookupZcashMe('maria'));
      expect(found.kind).not.toBe('profile');
    },
  );

  test.each(['clearnet', 'nym'] as const)(
    'Tests that the registry download on %s fails as too large and keeps nothing when a page is 10 MB',
    async route => {
      setPrivateLookups(route === 'nym');
      body = HUGE_PAGE;
      expect(HUGE_PAGE.length).toBeGreaterThan(REGISTRY_MAX_PAGE_BYTES);
      await expect(
        quick(() => loadRegistry('mainnet', route)),
      ).resolves.toEqual({ kind: 'failed', reason: 'too-large' });
    },
  );

  test.each(['clearnet', 'nym'] as const)(
    'Tests that the registry download on %s keeps no name when a page is nested 30,000 levels deep. A name lookup then finds nobody.',
    async route => {
      setPrivateLookups(route === 'nym');
      body = rpc(DEEP);
      const outcome = await quick(() => loadRegistry('mainnet', route));
      expect(outcome.kind === 'registry' ? outcome.registry.count : 0).toBe(0);
      setLocalRegistry(true);
      await expect(resolveZnsName('maria.zec', MAIN)).resolves.toEqual({
        ok: false,
        reason: 'not-found',
      });
    },
  );

  test('Tests that a History name over Nym is not shown when the indexer sends 10 MB for the reverse lookup', async () => {
    setPrivateLookups(true);
    body = rpc(`[${record}]`).replace(/]}$/, `]${' '.repeat(TEN_MB)}}`);
    const found = await quick(() => reverseZnsName(MARIA, MAIN));
    expect(found.kind).toBe('failed');
  });
});

describe('Names longer than 62 characters', () => {
  const long = 'a'.repeat(63);

  test.each([`${long}.zec`, `${long}.zcash`, long])(
    'Tests that the field does not read %s as a name to look up',
    typed => {
      expect(parseTypedName(typed).kind).not.toBe('alias');
    },
  );

  test.each([false, true])(
    'Tests that a 63-character name sends no request to ZNS or Zcash.me and reads as nobody holding it. Nym on: %s.',
    async nym => {
      setPrivateLookups(nym);
      const sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
      await expect(resolveZnsName(`${long}.zec`, MAIN)).resolves.toEqual({
        ok: false,
        reason: 'not-found',
      });
      await expect(lookupZcashMe(long)).resolves.toEqual({
        kind: 'not-found',
      });
      expect(sdkName).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockMixnetHttp).not.toHaveBeenCalled();
    },
  );

  test('Tests that a 62-character name is asked when it is typed. The limit sits at 62.', async () => {
    const sdkName = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(null as never);
    const name = 'a'.repeat(62);
    expect(parseTypedName(`${name}.zec`)).toEqual({
      kind: 'alias',
      alias: `${name}.zec`,
    });
    await resolveZnsName(`${name}.zec`, MAIN);
    expect(sdkName).toHaveBeenCalledWith(name);
  });
});
