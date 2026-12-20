const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache } from '@app/uris/resolveZnsName';
import {
  clearHistoryNames,
  historyNameOf,
  rememberHistoryName,
  requestHistoryName,
  reverseZnsName,
  subscribeHistoryNames,
} from '@app/uris/reverseZns';
import { parseZnsReverse, znsReverseRequest } from '@app/uris/znsRpc';

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const OTHER = 'u1lllllllllllllllllllllllllllllllllllllllllllllllllllllllll';
const main = ChainNameEnum.mainChainName;

const registration = (name: string, address: string) => ({
  name,
  address,
  txid: 't',
  height: 1,
  nonce: 0,
  signature: null,
  lastAction: 'CLAIM' as const,
  listing: null,
});

/** The mixnet answer to a JSON-RPC body: the reverse list for an address, the registration for a name. */
const mixnetIndexer =
  (byAddress: Record<string, string[]>, byName: Record<string, string>) =>
  async (request: { body: string }) => {
    const { query } = JSON.parse(request.body).params;
    const result = query.startsWith('u1')
      ? (byAddress[query] ?? []).map(name => ({ name, address: query }))
      : byName[query]
        ? { name: query, address: byName[query] }
        : null;
    return {
      kind: 'answered',
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, result }),
    };
  };

const fetchMock = jest.fn();
const realFetch = global.fetch;

beforeAll(() => {
  global.fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearHistoryNames();
  setLookupTransports();
  setPrivateLookups(false);
});

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('reverse lookup over clearnet', () => {
  test('Tests that a name shows when its forward lookup returns the paid address. The SDK asks for at most five names.', async () => {
    const reverse = jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([registration('alice', PAID)]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(registration('alice', PAID));

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'named',
      name: 'alice',
    });
    expect(reverse).toHaveBeenCalledWith(PAID, 5);
  });

  test('Tests that the address reads as unnamed when the SDK answers the reverse lookup with no list. No forward lookup leaves.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue(null as never);
    const forward = jest.spyOn(ZNS.prototype, 'resolveName');

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'unnamed',
    });
    expect(forward).not.toHaveBeenCalled();
  });

  test('Tests that a listed name nobody holds any more is skipped and the next one shows. The forward lookup of the first answers not found.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([
        registration('gone', PAID),
        registration('alice', PAID),
      ]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockImplementation(async name =>
        name === 'alice' ? registration('alice', PAID) : (null as never),
      );

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'named',
      name: 'alice',
    });
  });

  test('Tests that a name is dropped when its forward lookup returns another address. A malicious indexer maps the paid address to a name it does not hold.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([registration('exchange', PAID)]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(registration('exchange', OTHER));

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'unnamed',
    });
  });

  test('Tests that the next name shows when the first one fails the forward check. Names outside a-z and 0-9 get no forward lookup.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([
        registration('Аlice', PAID),
        registration('bank', PAID),
        registration('bob', PAID),
      ]);
    const forward = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockImplementation(async name =>
        registration(name, name === 'bob' ? PAID : OTHER),
      );

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'named',
      name: 'bob',
    });
    expect(forward.mock.calls.map(([name]) => name)).toEqual(['bank', 'bob']);
  });

  test('Tests that no name shows when two names pass the forward check. Anyone can point a name at any address.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([
        registration('shop', PAID),
        registration('kaspishop', PAID),
      ]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockImplementation(async name => registration(name, PAID));

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'several',
    });
  });

  test('Tests that no name shows and no forward lookup leaves when the indexer lists more than three names.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue(
        ['a', 'b', 'c', 'd'].map(name => registration(name, PAID)),
      );
    const forward = jest.spyOn(ZNS.prototype, 'resolveName');

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'several',
    });
    expect(forward).not.toHaveBeenCalled();
  });

  test('Tests that no request leaves when the address is transparent, Sapling or from another network. ZNS registrations hold unified addresses only.', async () => {
    const reverse = jest.spyOn(ZNS.prototype, 'resolveAddress');

    for (const address of [
      't1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs',
      'zs1sapling',
      'utest1testnetaddress',
    ]) {
      await expect(reverseZnsName(address, main)).resolves.toEqual({
        kind: 'unnamed',
      });
    }
    await expect(
      reverseZnsName(PAID, ChainNameEnum.regtestChainName),
    ).resolves.toEqual({ kind: 'unnamed' });
    expect(reverse).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that a unified address in capitals reads as unnamed and sends no request. No History name rests on a spelling the indexer never stores.', async () => {
    const reverse = jest.spyOn(ZNS.prototype, 'resolveAddress');

    await expect(reverseZnsName(PAID.toUpperCase(), main)).resolves.toEqual({
      kind: 'unnamed',
    });
    expect(reverse).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that the lookup fails as network when the indexer throws.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockRejectedValue(new Error('down'));

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'failed',
      reason: 'network',
    });
  });
});

describe('reverse lookup with private lookups on', () => {
  beforeEach(() => setPrivateLookups(true));

  test('Tests that both lookups travel the mixnet and the name carries via Nym when private lookups are on. Neither fetch nor the SDK sees a request.', async () => {
    const sdkReverse = jest.spyOn(ZNS.prototype, 'resolveAddress');
    const sdkForward = jest.spyOn(ZNS.prototype, 'resolveName');
    mockMixnetHttp.mockImplementation(
      mixnetIndexer({ [PAID]: ['alice'] }, { alice: PAID }),
    );

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'named',
      name: 'alice',
      via: 'nym',
    });
    expect(mockMixnetHttp).toHaveBeenCalledTimes(2);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdkReverse).not.toHaveBeenCalled();
    expect(sdkForward).not.toHaveBeenCalled();
  });

  test('Tests that the lookup fails as mixnet with no clearnet retry when the mixnet fails.', async () => {
    const sdkReverse = jest.spyOn(ZNS.prototype, 'resolveAddress');
    mockMixnetHttp.mockResolvedValue({ kind: 'failed', message: 'no exit' });

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'failed',
      reason: 'mixnet',
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdkReverse).not.toHaveBeenCalled();
  });

  test('Tests that the forward check also runs over the mixnet and drops a mismatched name.', async () => {
    mockMixnetHttp.mockImplementation(
      mixnetIndexer({ [PAID]: ['alice'] }, { alice: OTHER }),
    );

    await expect(reverseZnsName(PAID, main)).resolves.toEqual({
      kind: 'unnamed',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('the History name queue', () => {
  test('Tests that one address asked by many rows makes one reverse lookup and every row reads the cached name.', async () => {
    const reverse = jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockResolvedValue([registration('alice', PAID)]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(registration('alice', PAID));
    const heard = jest.fn();
    const stop = subscribeHistoryNames(heard);

    requestHistoryName(main, PAID);
    requestHistoryName(main, PAID);
    await settle();
    requestHistoryName(main, PAID);
    await settle();

    expect(reverse).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(historyNameOf(main, PAID)).toEqual({ kind: 'named', name: 'alice' });
    stop();
  });

  test('Tests that the cache keeps names apart by network. A mainnet answer is never read on testnet.', async () => {
    const TEST = 'utest1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqq';
    const reverse = jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockImplementation(async address => [
        registration(address.startsWith('utest') ? 'tess' : 'alice', address),
      ]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockImplementation(async name =>
        registration(name, name === 'tess' ? TEST : PAID),
      );

    requestHistoryName(main, PAID);
    await settle();
    expect(historyNameOf(ChainNameEnum.testChainName, PAID)).toBeUndefined();

    requestHistoryName(ChainNameEnum.testChainName, TEST);
    await settle();
    expect(reverse).toHaveBeenCalledTimes(2);
    expect(historyNameOf(main, PAID)).toEqual({ kind: 'named', name: 'alice' });
    expect(historyNameOf(ChainNameEnum.testChainName, TEST)).toEqual({
      kind: 'named',
      name: 'tess',
    });
    expect(historyNameOf(ChainNameEnum.testChainName, PAID)).toBeUndefined();
  });

  test('Tests that a lookup in flight when the names are cleared keeps no answer, and the next request asks again.', async () => {
    let answer: (
      names: Awaited<ReturnType<ZNS['resolveAddress']>>,
    ) => void = () => {};
    const reverse = jest
      .spyOn(ZNS.prototype, 'resolveAddress')
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            answer = resolve;
          }),
      )
      .mockResolvedValue([]);
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue(registration('alice', PAID));

    requestHistoryName(main, PAID);
    await settle();
    clearHistoryNames();
    answer([registration('alice', PAID)]);
    await settle();
    expect(historyNameOf(main, PAID)).toBeUndefined();

    requestHistoryName(main, PAID);
    await settle();
    expect(reverse).toHaveBeenCalledTimes(2);
    expect(historyNameOf(main, PAID)).toEqual({ kind: 'unnamed' });
  });

  test('Tests that a History name is kept for no network and tells no listener when the wallet is on regtest.', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeHistoryNames(listener);
    rememberHistoryName(ChainNameEnum.regtestChainName, PAID, {
      kind: 'named',
      name: 'alice',
    });
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
    expect(historyNameOf(ChainNameEnum.regtestChainName, PAID)).toBeUndefined();
    expect(historyNameOf(main, PAID)).toBeUndefined();
  });

  test('Tests that a failed History lookup is forgotten after a minute while a found name is kept for thirty.', () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    rememberHistoryName(main, PAID, { kind: 'failed', reason: 'network' });
    rememberHistoryName(main, OTHER, { kind: 'named', name: 'alice' });
    now.mockReturnValue(1_000_000 + 60_000 - 1);
    expect(historyNameOf(main, PAID)).toEqual({
      kind: 'failed',
      reason: 'network',
    });
    now.mockReturnValue(1_000_000 + 60_000 + 1);
    expect(historyNameOf(main, PAID)).toBeUndefined();
    expect(historyNameOf(main, OTHER)).toEqual({
      kind: 'named',
      name: 'alice',
    });
    now.mockReturnValue(1_000_000 + 30 * 60_000 + 1);
    expect(historyNameOf(main, OTHER)).toBeUndefined();
  });

  test('Tests that clearing the History names tells each listener once and forgets the kept names.', () => {
    rememberHistoryName(main, PAID, { kind: 'named', name: 'alice' });
    const listener = jest.fn();
    const unsubscribe = subscribeHistoryNames(listener);
    clearHistoryNames();
    unsubscribe();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(historyNameOf(main, PAID)).toBeUndefined();
  });

  test('Tests that at most two lookups run at once when many addresses wait.', async () => {
    let open = 0;
    let most = 0;
    jest.spyOn(ZNS.prototype, 'resolveAddress').mockImplementation(async () => {
      open += 1;
      most = Math.max(most, open);
      await settle();
      open -= 1;
      return [];
    });

    for (let i = 0; i < 6; i += 1) {
      requestHistoryName(main, `${PAID}${'q'.repeat(i)}`);
    }
    for (let i = 0; i < 8; i += 1) {
      await settle();
    }

    expect(most).toBe(2);
    expect(historyNameOf(main, PAID)).toEqual({ kind: 'unnamed' });
  });
});

describe('the reverse resolve request', () => {
  test('Tests that the request carries the address as the resolve query with a limit of five.', () => {
    expect(JSON.parse(znsReverseRequest('mainnet', PAID).body ?? '')).toEqual({
      jsonrpc: '2.0',
      id: 1,
      method: 'resolve',
      params: { query: PAID, limit: 5 },
    });
  });

  test('Tests that the parser reads a null result as no names and anything else as malformed when the answer has no list.', () => {
    const answer = (body: string, status = 200) =>
      parseZnsReverse({ status, contentType: '', contentLength: 0, body });

    expect(answer('{"result":null}')).toEqual({ kind: 'names', names: [] });
    expect(answer('{"result":[{"name":"a"},{"x":1}]}')).toEqual({
      kind: 'names',
      names: ['a'],
    });
    expect(answer('{"result":{"name":"a"}}')).toEqual({ kind: 'malformed' });
    expect(answer('{"result":[]}', 500)).toEqual({ kind: 'malformed' });
    expect(answer('<html>')).toEqual({ kind: 'malformed' });
  });

  test.each([
    ['null', 'null'],
    ['a number', '7'],
    ['a string', '"u1"'],
    ['an object without result', '{"names":["a"]}'],
  ])(
    'Tests that the parser reads the answer as malformed when the body is %s.',
    (_label, body) => {
      expect(
        parseZnsReverse({
          status: 200,
          contentType: '',
          contentLength: 0,
          body,
        }),
      ).toEqual({ kind: 'malformed' });
    },
  );
});
