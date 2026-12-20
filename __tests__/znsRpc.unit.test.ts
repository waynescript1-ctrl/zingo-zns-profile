import {
  askZnsIndexer,
  askZnsRegistration,
  askZnsReverse,
  parseZnsResolve,
  znsResolveRequest,
} from '@app/uris/znsRpc';

const json = (status: number, body: unknown) => ({
  status,
  contentType: 'application/json',
  contentLength: 0,
  body: JSON.stringify(body),
});

describe('znsResolveRequest', () => {
  test('Tests that the request is a JSON-RPC resolve POST to the indexer of the network.', () => {
    const request = znsResolveRequest('mainnet', 'zooko');
    expect(request.method).toBe('POST');
    expect(request.url).toBe('https://light.zcash.me/zns-mainnet');
    expect(JSON.parse(request.body ?? '')).toEqual({
      jsonrpc: '2.0',
      id: 1,
      method: 'resolve',
      params: { query: 'zooko' },
    });
  });
});

describe('parseZnsResolve', () => {
  test('Tests that a result with an address reads as that address.', () => {
    expect(
      parseZnsResolve(json(200, { result: { name: 'zooko', address: 'u1z' } })),
    ).toEqual({ kind: 'address', address: 'u1z' });
  });

  test('Tests that a null result reads as not found.', () => {
    expect(parseZnsResolve(json(200, { result: null }))).toEqual({
      kind: 'not-found',
    });
  });

  test.each([
    ['a non-200 status', json(502, { result: null })],
    ['an RPC error', json(200, { error: { code: -1, message: 'x' } })],
    ['a result without an address', json(200, { result: { name: 'z' } })],
    [
      'a body that is not JSON',
      { status: 200, contentType: '', contentLength: 0, body: '<html>' },
    ],
  ])('Tests that %s reads as malformed.', (_label, response) => {
    expect(parseZnsResolve(response)).toEqual({ kind: 'malformed' });
  });
});

describe('askZnsIndexer', () => {
  test('Tests that a failed mixnet request comes back as mixnet.', async () => {
    await expect(
      askZnsIndexer('mainnet', 'zooko', async () => ({
        kind: 'failed',
        route: 'nym',
        reason: 'mixnet',
      })),
    ).resolves.toEqual({ kind: 'failed', reason: 'mixnet' });
  });

  test('Tests that a failed clearnet request comes back as network.', async () => {
    await expect(
      askZnsIndexer('mainnet', 'zooko', async () => ({
        kind: 'failed',
        route: 'clearnet',
        reason: 'network',
      })),
    ).resolves.toEqual({ kind: 'failed', reason: 'network' });
  });

  test('Tests that an address that came over the mixnet carries its route.', async () => {
    await expect(
      askZnsIndexer('mainnet', 'zooko', async () => ({
        kind: 'answered',
        route: 'nym',
        response: json(200, { result: { address: 'u1z' } }),
      })),
    ).resolves.toEqual({ kind: 'address', address: 'u1z', via: 'nym' });
  });

  test('Tests that an address that came in the open carries the clearnet route and its hold.', async () => {
    await expect(
      askZnsIndexer('mainnet', 'zooko', async () => ({
        kind: 'answered',
        route: 'clearnet',
        response: json(200, {
          result: {
            address: 'u1z',
            txid: 'a'.repeat(64),
            height: 7,
            last_action: 'claim',
          },
        }),
      })),
    ).resolves.toEqual({
      kind: 'address',
      address: 'u1z',
      via: 'clearnet',
      hold: {
        kind: 'start',
        registration: { txid: 'a'.repeat(64), height: 7 },
      },
    });
  });
});

describe('askZnsRegistration', () => {
  test.each([
    ['nym', 'mixnet'],
    ['clearnet', 'network'],
  ] as const)(
    'Tests that a failed events request on %s reads as no registration.',
    async (route, reason) => {
      await expect(
        askZnsRegistration('mainnet', 'zooko', async () => ({
          kind: 'failed',
          route,
          reason,
        })),
      ).resolves.toBeUndefined();
    },
  );
});

describe('askZnsReverse', () => {
  test.each([
    ['nym', 'mixnet'],
    ['clearnet', 'network'],
  ] as const)(
    'Tests that a failed reverse request on %s comes back as %s.',
    async (route, reason) => {
      await expect(
        askZnsReverse('mainnet', 'u1z', async () => ({
          kind: 'failed',
          route,
          reason,
        })),
      ).resolves.toEqual({ kind: 'failed', reason });
    },
  );
});
