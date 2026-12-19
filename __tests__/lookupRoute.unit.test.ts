const mockModules: Record<string, unknown> = {};
jest.mock('react-native', () => ({
  get NativeModules() {
    return mockModules;
  },
}));

import {
  lookup,
  setLookupTransports,
  setPrivateLookups,
} from '@app/uris/lookupRoute';
import { NYM_TIMEOUT_MS } from '@app/uris/lookupTransport';

const request = {
  method: 'POST' as const,
  url: 'https://light.zcash.me/zns-mainnet',
  headers: { 'Content-Type': 'application/json' },
  body: '{"jsonrpc":"2.0"}',
};

const nativeAnswer = JSON.stringify({
  status: 200,
  contentType: 'application/json',
  body: '{"result":null}',
});

const fetchMock = jest.fn(async () => ({
  status: 200,
  headers: { get: () => 'application/json' },
  text: async () => '{"result":null}',
}));

const modules = mockModules;
const realFetch = global.fetch;

beforeAll(() => {
  (global as { fetch: unknown }).fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
});

beforeEach(() => {
  jest.clearAllMocks();
  setLookupTransports();
});

afterEach(() => {
  setPrivateLookups(false);
  jest.useRealTimers();
});

describe('lookup with the transports the app wires by default', () => {
  test('Tests that a private lookup goes to the native mixnet request with the route deadline and never to fetch', async () => {
    const mixnetHttpRequest = jest.fn(async () => nativeAnswer);
    modules.NymTransportModule = { mixnetHttpRequest };
    setPrivateLookups(true);

    await expect(lookup(request)).resolves.toEqual({
      kind: 'answered',
      route: 'nym',
      response: {
        status: 200,
        contentType: 'application/json',
        contentLength: 0,
        body: '{"result":null}',
      },
    });
    expect(mixnetHttpRequest).toHaveBeenCalledWith(
      'POST',
      request.url,
      JSON.stringify(request.headers),
      request.body,
      NYM_TIMEOUT_MS,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that a lookup goes to fetch and never to the native module when private lookups are off', async () => {
    const mixnetHttpRequest = jest.fn(async () => nativeAnswer);
    modules.NymTransportModule = { mixnetHttpRequest };

    const outcome = await lookup(request);

    expect(outcome).toMatchObject({ kind: 'answered', route: 'clearnet' });
    expect(fetchMock).toHaveBeenCalledWith(
      request.url,
      expect.objectContaining({ method: 'POST', body: request.body }),
    );
    expect(mixnetHttpRequest).not.toHaveBeenCalled();
  });

  test('Tests that a private lookup fails as unsupported and sends nothing in the open when the native module has no mixnet request, as on iOS', async () => {
    modules.NymTransportModule = {};
    setPrivateLookups(true);

    await expect(lookup(request)).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'unsupported',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that a private lookup fails as unsupported when the native module is missing altogether', async () => {
    modules.NymTransportModule = undefined;
    setPrivateLookups(true);

    await expect(lookup(request)).resolves.toMatchObject({
      kind: 'failed',
      reason: 'unsupported',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that a rejected native request reads as a mixnet failure and never falls back to fetch', async () => {
    modules.NymTransportModule = {
      mixnetHttpRequest: jest.fn(async () => {
        throw Object.assign(new Error('exit node gone'), { code: 'Mixnet' });
      }),
    };
    setPrivateLookups(true);

    await expect(lookup(request)).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'mixnet',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that a malformed native answer reads as a mixnet failure', async () => {
    modules.NymTransportModule = {
      mixnetHttpRequest: jest.fn(async () => '{"status":"200"}'),
    };
    setPrivateLookups(true);

    await expect(lookup(request)).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'mixnet',
    });
  });

  test('Tests that a native request that never settles ends as a mixnet failure at the route deadline', async () => {
    jest.useFakeTimers();
    modules.NymTransportModule = {
      mixnetHttpRequest: jest.fn(() => new Promise<string>(() => {})),
    };
    setPrivateLookups(true);

    const outcome = lookup(request);
    await jest.advanceTimersByTimeAsync(NYM_TIMEOUT_MS);

    await expect(outcome).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'mixnet',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('Tests that the defaults come back after a test or a proof replaced the transports', async () => {
    const nym = { route: 'nym' as const, send: jest.fn() };
    setLookupTransports({ nym });
    setLookupTransports();
    modules.NymTransportModule = {
      mixnetHttpRequest: jest.fn(async () => nativeAnswer),
    };
    setPrivateLookups(true);

    await lookup(request);

    expect(nym.send).not.toHaveBeenCalled();
  });
});
