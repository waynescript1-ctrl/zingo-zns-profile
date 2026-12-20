import {
  CLEARNET_TIMEOUT_MS,
  LookupOutcome,
  LookupTransport,
  NYM_TIMEOUT_MS,
  fetchTransport,
  routeFor,
  sendLookup,
  timeoutFor,
} from '@app/uris/lookupTransport';

const request = {
  method: 'GET' as const,
  url: 'https://zcash.me/api/lookup/zooko',
};

const answered = (route: 'nym' | 'clearnet'): LookupOutcome => ({
  kind: 'answered',
  route,
  response: {
    status: 200,
    contentType: 'application/json',
    contentLength: 0,
    body: '{}',
  },
});

const transport = (
  route: 'nym' | 'clearnet',
  send: LookupTransport['send'],
): LookupTransport => ({ route, send: jest.fn(send) });

describe('routeFor', () => {
  test('Tests that the lookup takes the mixnet when private lookups are on and clearnet when they are off.', () => {
    expect(routeFor(true)).toBe('nym');
    expect(routeFor(false)).toBe('clearnet');
  });
});

describe('timeoutFor', () => {
  test('Tests that a mixnet lookup gets the longer deadline. The first mixnet request builds a Nym client.', () => {
    expect(timeoutFor('clearnet')).toBe(CLEARNET_TIMEOUT_MS);
    expect(timeoutFor('nym')).toBe(NYM_TIMEOUT_MS);
    expect(NYM_TIMEOUT_MS).toBeGreaterThan(CLEARNET_TIMEOUT_MS);
  });
});

describe('sendLookup', () => {
  test('Tests that a private lookup that fails on the mixnet comes back as mixnet and never reaches the clearnet transport.', async () => {
    const nym = transport('nym', async () => ({
      kind: 'failed',
      route: 'nym',
      reason: 'mixnet',
    }));
    const clearnet = transport('clearnet', async () => answered('clearnet'));
    const outcome = await sendLookup('nym', { nym, clearnet }, request);
    expect(outcome).toEqual({ kind: 'failed', route: 'nym', reason: 'mixnet' });
    expect(clearnet.send).not.toHaveBeenCalled();
  });

  test('Tests that a private lookup whose transport throws comes back as mixnet and never reaches the clearnet transport.', async () => {
    const nym = transport('nym', async () => {
      throw new Error('proxy died');
    });
    const clearnet = transport('clearnet', async () => answered('clearnet'));
    await expect(
      sendLookup('nym', { nym, clearnet }, request),
    ).resolves.toEqual({ kind: 'failed', route: 'nym', reason: 'mixnet' });
    expect(clearnet.send).not.toHaveBeenCalled();
  });

  test('Tests that a private lookup without a mixnet transport fails as unsupported when only a clearnet transport exists.', async () => {
    const clearnet = transport('clearnet', async () => answered('clearnet'));
    await expect(sendLookup('nym', { clearnet }, request)).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'unsupported',
    });
    expect(clearnet.send).not.toHaveBeenCalled();
  });

  test('Tests that a clearnet lookup without a clearnet transport fails as network and never reaches the mixnet transport.', async () => {
    const nym = transport('nym', async () => answered('nym'));
    await expect(sendLookup('clearnet', { nym }, request)).resolves.toEqual({
      kind: 'failed',
      route: 'clearnet',
      reason: 'network',
    });
    expect(nym.send).not.toHaveBeenCalled();
  });

  test('Tests that a private lookup fails when a clearnet transport sits in the mixnet slot. The wiring mistake must not leak the request.', async () => {
    const wrong = transport('clearnet', async () => answered('clearnet'));
    await expect(sendLookup('nym', { nym: wrong }, request)).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'unsupported',
    });
    expect(wrong.send).not.toHaveBeenCalled();
  });

  test('Tests that an answer reporting another route reads as a mixnet failure when the lookup is private.', async () => {
    const liar = transport('nym', async () => answered('clearnet'));
    await expect(sendLookup('nym', { nym: liar }, request)).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'mixnet',
    });
  });

  test('Tests that the transport gets the route deadline when the lookup is sent.', async () => {
    const nym = transport('nym', async () => answered('nym'));
    await sendLookup('nym', { nym }, request);
    expect(nym.send).toHaveBeenCalledWith(request, NYM_TIMEOUT_MS, undefined);
  });

  test('Tests that a clearnet lookup stays on clearnet when the mixnet transport exists.', async () => {
    const nym = transport('nym', async () => answered('nym'));
    const clearnet = transport('clearnet', async () => answered('clearnet'));
    await expect(
      sendLookup('clearnet', { nym, clearnet }, request),
    ).resolves.toEqual(answered('clearnet'));
    expect(nym.send).not.toHaveBeenCalled();
  });
});

describe('fetchTransport', () => {
  afterEach(() => jest.useRealTimers());

  test('Tests that a request past its deadline fails with the failure of its route and aborts the fetch.', async () => {
    jest.useFakeTimers();
    let signal: AbortSignal | undefined;
    const hang = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise<never>(() => {
          signal = init.signal;
        }),
    );
    const pending = fetchTransport('nym', hang).send(request, 1000);
    jest.advanceTimersByTime(1000);
    await expect(pending).resolves.toEqual({
      kind: 'failed',
      route: 'nym',
      reason: 'mixnet',
    });
    expect(signal?.aborted).toBe(true);
  });

  test('Tests that the transport sends the method, headers and body of a POST and reads the content type.', async () => {
    const fetchImpl = jest.fn(async () => ({
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => '{"result":null}',
    }));
    const post = {
      method: 'POST' as const,
      url: 'https://light.zcash.me/zns-mainnet',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    };
    await expect(
      fetchTransport('clearnet', fetchImpl).send(post, 5000),
    ).resolves.toEqual({
      kind: 'answered',
      route: 'clearnet',
      response: {
        status: 200,
        contentType: 'application/json',
        contentLength: 0,
        body: '{"result":null}',
      },
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      post.url,
      expect.objectContaining({
        method: 'POST',
        headers: post.headers,
        body: '{}',
      }),
    );
  });

  test.each([
    ['a number', '2048', 2048],
    ['no number', 'many', 0],
    ['missing', undefined, 0],
  ])(
    'Tests that the content length reads as the header value or 0 when the header is %s.',
    async (_label, header, length) => {
      const fetchImpl = jest.fn(async () => ({
        status: 200,
        headers: {
          get: (name: string) =>
            name === 'content-length' ? (header ?? null) : 'application/json',
        },
        text: async () => '{}',
      }));
      const outcome = await fetchTransport('clearnet', fetchImpl).send(
        request,
        5000,
      );
      expect(outcome).toEqual(
        expect.objectContaining({
          response: expect.objectContaining({ contentLength: length }),
        }),
      );
    },
  );

  test('Tests that the fetch aborts when the caller fires its signal.', async () => {
    let signal: AbortSignal | undefined;
    const hang = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise<never>((_resolve, reject) => {
          signal = init.signal;
          init.signal.addEventListener('abort', () => reject(new Error('x')));
        }),
    );
    const caller = new AbortController();
    const pending = fetchTransport('clearnet', hang).send(
      request,
      5000,
      caller.signal,
    );
    caller.abort();
    await expect(pending).resolves.toEqual({
      kind: 'failed',
      route: 'clearnet',
      reason: 'network',
    });
    expect(signal?.aborted).toBe(true);
  });
  test('Tests that the fetch starts with an aborted signal when the caller fired its signal before the send. The lookup fails on its route.', async () => {
    let signal: AbortSignal | undefined;
    const fetchImpl = jest.fn(
      async (_url: string, init: { signal: AbortSignal }) => {
        signal = init.signal;
        if (init.signal.aborted) {
          throw new Error('aborted');
        }
        return {
          status: 200,
          headers: { get: () => 'application/json' },
          text: async () => '{}',
        };
      },
    );
    const caller = new AbortController();
    caller.abort();
    await expect(
      fetchTransport('nym', fetchImpl).send(request, 5000, caller.signal),
    ).resolves.toEqual({ kind: 'failed', route: 'nym', reason: 'mixnet' });
    expect(signal?.aborted).toBe(true);
  });
});
