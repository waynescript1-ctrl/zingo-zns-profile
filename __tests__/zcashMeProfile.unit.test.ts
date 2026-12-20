import {
  clearZcashMeCache,
  lookupZcashMe,
  parseZcashMeProfile,
  peekZcashMe,
  zcashMeAnsweredAt,
  zcashMeCacheSize,
  zcashMeCheckFor,
  ZcashMeLookup,
  zcashMeUsername,
} from '@app/uris/zcashMeProfile';

const raw = (
  status: number,
  text: string,
  headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
  },
) =>
  jest.fn(async (_url: string, _init: { signal: AbortSignal }) => ({
    status,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
    text: async () => text,
  }));

const answer = (status: number, body?: unknown) =>
  raw(status, JSON.stringify(body ?? null));

const zcash = {
  username: 'zcash',
  display_name: null,
  address: 'u1pay',
  address_verified: true,
  zns_active: false,
  last_verified_at: '2025-10-23T10:58:54.721199+00:00',
  bio: null,
  profile_image_url: 'https://example.org/a.png',
  links: [
    { platform: 'X', label: 'PathMunger', url: 'https://x.com/PathMunger' },
  ],
};

const profileOf = (lookup: ZcashMeLookup) => {
  if (lookup.kind !== 'profile') {
    throw new Error(`expected a profile, got ${lookup.kind}`);
  }
  return lookup.profile;
};

beforeEach(() => {
  clearZcashMeCache();
  jest.restoreAllMocks();
});

describe('lookupZcashMe', () => {
  test('Tests that the lookup sends the bare lower-case username to zcash.me', async () => {
    const fetchImpl = answer(200, zcash);
    await lookupZcashMe(' ZCash ', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toBe(
      'https://zcash.me/api/lookup/zcash',
    );
  });

  test('Tests that a 200 answer becomes a profile with the verified flag and the links', async () => {
    const profile = profileOf(
      await lookupZcashMe('zcash', { fetchImpl: answer(200, zcash) }),
    );
    expect(profile).toEqual({
      username: 'zcash',
      displayName: undefined,
      address: 'u1pay',
      addressVerified: true,
      verifiedAt: '2025-10-23T10:58:54.721199+00:00',
      links: [
        { platform: 'X', label: 'PathMunger', url: 'https://x.com/PathMunger' },
      ],
    });
  });

  test('Tests that a 404 answer reads as no profile', async () => {
    await expect(
      lookupZcashMe('nobody', { fetchImpl: answer(404) }),
    ).resolves.toEqual({
      kind: 'not-found',
    });
  });

  test('Tests that a server error, a thrown fetch and a body without an address read as network', async () => {
    await expect(
      lookupZcashMe('zcash', { fetchImpl: answer(500) }),
    ).resolves.toEqual({
      kind: 'network',
    });
    await expect(
      lookupZcashMe('zcash', {
        fetchImpl: jest.fn(async () => Promise.reject(new Error('offline'))),
      }),
    ).resolves.toEqual({ kind: 'network' });
    await expect(
      lookupZcashMe('zcash', { fetchImpl: answer(200, { username: 'zcash' }) }),
    ).resolves.toEqual({ kind: 'network' });
  });

  test('Tests that the lookup sends the bare username when it gets a ZNS alias', async () => {
    const fetchImpl = answer(200, zcash);
    await lookupZcashMe('ALICE.zcash', { fetchImpl });
    expect(fetchImpl.mock.calls[0][0]).toBe(
      'https://zcash.me/api/lookup/alice',
    );
  });

  test('Tests that a name zcash.me cannot hold is never sent', async () => {
    const fetchImpl = answer(200, zcash);
    for (const name of [
      '',
      'a/b',
      '../x',
      'name?x=1',
      'a'.repeat(63),
      '\u212Aelvin',
    ]) {
      await expect(lookupZcashMe(name, { fetchImpl })).resolves.toEqual({
        kind: 'not-found',
      });
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('zcashMeUsername', () => {
  test('Tests that the username is the trimmed lower-case name without the ZNS suffix', () => {
    expect(zcashMeUsername('ALICE.zcash')).toBe('alice');
    expect(zcashMeUsername(' alice ')).toBe('alice');
    expect(zcashMeUsername('Alice.ZEC')).toBe('alice');
    expect(zcashMeUsername('bob_the-builder')).toBe('bob_the-builder');
  });

  test('Tests that a name with a character outside ASCII is rejected. The Cyrillic a, the Kelvin sign and the dotted capital I look like ASCII letters or become them in lower case.', () => {
    for (const name of [
      '\u0430lice',
      '\u212Aelvin',
      '\u0130van',
      'alice\u200b',
      '\uff41lice',
    ]) {
      expect(zcashMeUsername(name)).toBeUndefined();
    }
  });

  test('Tests that a name with a dot, a slash or no text left after the suffix is rejected', () => {
    for (const name of ['.zcash', 'a.b', 'alice.zcash.zcash', 'a/b', '']) {
      expect(zcashMeUsername(name)).toBeUndefined();
    }
  });
});

describe('lookupZcashMe cache', () => {
  test('Tests that one request serves every lookup of a name within ten minutes. The names differ in case and spaces, and two lookups overlap.', async () => {
    const fetchImpl = answer(200, zcash);
    const [first, second] = await Promise.all([
      lookupZcashMe('zcash', { fetchImpl }),
      lookupZcashMe(' ZCASH ', { fetchImpl }),
    ]);
    const third = await lookupZcashMe('Zcash', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
    expect(third).toEqual(first);
  });

  test('Tests that a name missing from Zcash.me is remembered as well', async () => {
    const fetchImpl = answer(404);
    await lookupZcashMe('nobody', { fetchImpl });
    await expect(lookupZcashMe('nobody', { fetchImpl })).resolves.toEqual({
      kind: 'not-found',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test('Tests that the lookup asks again when the cached answer is older than ten minutes', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const fetchImpl = answer(200, zcash);
    await lookupZcashMe('zcash', { fetchImpl });
    now.mockReturnValue(1_000_000 + 10 * 60 * 1000 - 1);
    await lookupZcashMe('zcash', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    now.mockReturnValue(1_000_000 + 10 * 60 * 1000 + 1);
    await lookupZcashMe('zcash', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  test('Tests that the lookup asks again after Zcash.me gave no answer', async () => {
    const fetchImpl = answer(500);
    await lookupZcashMe('zcash', { fetchImpl });
    await lookupZcashMe('zcash', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  test('Tests that a text that is no Zcash.me username has no answer time and no cached answer. A valid name next to it has both.', async () => {
    const fetchImpl = answer(200, zcash);
    await lookupZcashMe('zcash', { fetchImpl });
    expect(zcashMeAnsweredAt('zcash')).toBeDefined();
    expect(peekZcashMe('zcash')).toBeDefined();
    expect(zcashMeAnsweredAt('zc ash')).toBeUndefined();
    expect(peekZcashMe('zc ash')).toBeUndefined();
  });

  test('Tests that each name has its own entry in the cache', async () => {
    const fetchImpl = answer(200, zcash);
    await lookupZcashMe('zcash', { fetchImpl });
    await lookupZcashMe('alice', { fetchImpl });
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      'https://zcash.me/api/lookup/zcash',
      'https://zcash.me/api/lookup/alice',
    ]);
  });
});

describe('lookupZcashMe cache size', () => {
  test('Tests that the cache drops the answers older than ten minutes when a new name is asked', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const fetchImpl = answer(200, zcash);
    await lookupZcashMe('zcash', { fetchImpl });
    await lookupZcashMe('alice', { fetchImpl });
    expect(zcashMeCacheSize()).toBe(2);
    now.mockReturnValue(1_000_000 + 10 * 60 * 1000 + 1);
    await lookupZcashMe('bob', { fetchImpl });
    expect(zcashMeCacheSize()).toBe(1);
  });

  test('Tests that the cache holds at most 200 names and drops the oldest first', async () => {
    const fetchImpl = answer(200, zcash);
    for (let i = 0; i <= 200; i += 1) {
      await lookupZcashMe(`name${i}`, { fetchImpl });
    }
    expect(zcashMeCacheSize()).toBe(200);
    await lookupZcashMe('name200', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(201);
    await lookupZcashMe('name0', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(202);
  });
});

describe('lookupZcashMe abort', () => {
  /** A fetch that answers only when the test says, and fails on abort. */
  const held = () => {
    let reply: (status: number) => void = () => {};
    const fetchImpl = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise<{
          status: number;
          headers: { get: (name: string) => string | null };
          text: () => Promise<string>;
        }>((resolve, reject) => {
          reply = status =>
            resolve({
              status,
              headers: { get: () => 'application/json' },
              text: async () => JSON.stringify(zcash),
            });
          init.signal.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
    );
    return { fetchImpl, reply: (status: number) => reply(status) };
  };

  test('Tests that the request stops and the lookup reads as aborted when its only caller fires the signal', async () => {
    const { fetchImpl } = held();
    const stop = new AbortController();
    const lookup = lookupZcashMe('zcash', { fetchImpl, signal: stop.signal });
    stop.abort();
    await expect(lookup).resolves.toEqual({ kind: 'aborted' });
    expect(fetchImpl.mock.calls[0][1].signal.aborted).toBe(true);
  });

  test('Tests that the request goes on when another caller still waits on it', async () => {
    const { fetchImpl, reply } = held();
    const stop = new AbortController();
    const first = lookupZcashMe('zcash', { fetchImpl, signal: stop.signal });
    const second = lookupZcashMe('zcash', { fetchImpl });
    stop.abort();
    reply(200);
    await expect(first).resolves.toEqual({ kind: 'aborted' });
    expect((await second).kind).toBe('profile');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test('Tests that an aborted lookup leaves nothing in the cache and the next lookup asks again', async () => {
    const { fetchImpl } = held();
    const stop = new AbortController();
    const lookup = lookupZcashMe('zcash', { fetchImpl, signal: stop.signal });
    stop.abort();
    await lookup;
    const again = answer(200, zcash);
    expect((await lookupZcashMe('zcash', { fetchImpl: again })).kind).toBe(
      'profile',
    );
    expect(again).toHaveBeenCalledTimes(1);
  });

  test('Tests that a signal fired before the lookup sends no request', async () => {
    const fetchImpl = answer(200, zcash);
    const stop = new AbortController();
    stop.abort();
    await expect(
      lookupZcashMe('zcash', { fetchImpl, signal: stop.signal }),
    ).resolves.toEqual({ kind: 'aborted' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('Tests that a cached answer is returned to a caller whose signal fires later', async () => {
    const fetchImpl = answer(200, zcash);
    await lookupZcashMe('zcash', { fetchImpl });
    const stop = new AbortController();
    const lookup = lookupZcashMe('zcash', { fetchImpl, signal: stop.signal });
    expect((await lookup).kind).toBe('profile');
    stop.abort();
    expect((await lookupZcashMe('zcash', { fetchImpl })).kind).toBe('profile');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('parseZcashMeProfile', () => {
  test('Tests that links other than https ones with a platform are dropped and at most four are kept', () => {
    const links = [
      { platform: 'X', url: ['javascript', 'alert(1)'].join(':') },
      { platform: 'Web', url: 'http://plain.example' },
      { url: 'https://no-platform.example' },
      'not an object',
      ...[1, 2, 3, 4, 5].map(n => ({
        platform: `P${n}`,
        url: `https://p${n}.example/u`,
      })),
    ];
    const profile = profileOf(
      parseZcashMeProfile({ ...zcash, links }, 'zcash'),
    );
    expect(profile.links.map(l => l.platform)).toEqual([
      'P1',
      'P2',
      'P3',
      'P4',
    ]);
    expect(profile.links[0].label).toBe('P1');
  });

  test('Tests that the verified flag is set only by a literal true', () => {
    for (const flag of ['true', 1, null, undefined]) {
      const profile = profileOf(
        parseZcashMeProfile({ ...zcash, address_verified: flag }, 'zcash'),
      );
      expect(profile.addressVerified).toBe(false);
    }
  });
});

describe('zcashMeCheckFor', () => {
  const verified = parseZcashMeProfile(zcash, 'zcash');
  const unverified = parseZcashMeProfile(
    { ...zcash, address_verified: false },
    'zcash',
  );

  test('Tests that a verified profile holding the payment address reads as verified', () => {
    expect(zcashMeCheckFor('zcash', verified, 'u1pay').kind).toBe('verified');
  });

  test('Tests that an unverified profile holding the payment address reads as unverified', () => {
    expect(zcashMeCheckFor('zcash', unverified, 'u1pay').kind).toBe(
      'unverified',
    );
  });

  test('Tests that a profile holding another address reads as other-address even when verified', () => {
    expect(zcashMeCheckFor('zcash', verified, 'u1znsaddress').kind).toBe(
      'other-address',
    );
  });

  test('Tests that an aborted lookup reads as unchecked', () => {
    expect(zcashMeCheckFor('zcash', { kind: 'aborted' }, 'u1pay')).toEqual({
      kind: 'unchecked',
      name: 'zcash',
    });
  });

  test('Tests that no profile reads as none and no answer reads as unchecked', () => {
    expect(zcashMeCheckFor('zcash', { kind: 'not-found' }, 'u1pay')).toEqual({
      kind: 'none',
    });
    expect(zcashMeCheckFor('zcash', { kind: 'network' }, 'u1pay')).toEqual({
      kind: 'unchecked',
      name: 'zcash',
    });
  });
});

describe('lookupZcashMe hostile answers', () => {
  const asked = (fetchImpl: ReturnType<typeof raw>) =>
    lookupZcashMe('zcash', { fetchImpl });

  test('Tests that an answer with another content type reads as no answer. HTML, plain text and a missing header are all refused.', async () => {
    for (const type of ['text/html', 'text/plain', 'application/jsonp']) {
      clearZcashMeCache();
      await expect(
        asked(raw(200, JSON.stringify(zcash), { 'content-type': type })),
      ).resolves.toEqual({ kind: 'network' });
    }
    clearZcashMeCache();
    await expect(asked(raw(200, JSON.stringify(zcash), {}))).resolves.toEqual({
      kind: 'network',
    });
  });

  test('Tests that a body over 64 KB reads as no answer, by its length and by its declared length', async () => {
    const big = JSON.stringify({ ...zcash, bio: 'x'.repeat(70 * 1024) });
    await expect(asked(raw(200, big))).resolves.toEqual({ kind: 'network' });
    clearZcashMeCache();
    const declared = raw(200, JSON.stringify(zcash), {
      'content-type': 'application/json',
      'content-length': String(1024 * 1024),
    });
    await expect(asked(declared)).resolves.toEqual({ kind: 'network' });
  });

  test('Tests that a body that is not JSON reads as no answer', async () => {
    await expect(asked(raw(200, '<html>'))).resolves.toEqual({
      kind: 'network',
    });
  });

  test('Tests that bidi overrides, isolates and control characters leave every shown field. A display name that reverses the text of the review loses its override.', async () => {
    const profile = profileOf(
      await asked(
        answer(200, {
          ...zcash,
          display_name: '\u202eecilA\u202c\u2066 Bob\u2069\u0007\n',
          links: [
            {
              platform: 'X\u200f',
              label: 'Path\u202dMunger\u0000',
              url: 'https://x.com/PathMunger',
            },
          ],
        }),
      ),
    );
    expect(profile.displayName).toBe('ecilA Bob');
    expect(profile.links).toEqual([
      { platform: 'X', label: 'PathMunger', url: 'https://x.com/PathMunger' },
    ]);
  });

  test('Tests that a link whose address holds a bidi character is dropped', async () => {
    const profile = profileOf(
      await asked(
        answer(200, {
          ...zcash,
          links: [
            { platform: 'Web', url: 'https://evil.example/\u202egnp.exe' },
          ],
        }),
      ),
    );
    expect(profile.links).toEqual([]);
  });

  test('Tests that the display name is cut to 64 characters and the username is the name that was asked', async () => {
    const profile = profileOf(
      await asked(
        answer(200, {
          ...zcash,
          username: 'someone-else',
          display_name: 'A'.repeat(500),
        }),
      ),
    );
    expect(profile.displayName).toBe('A'.repeat(64));
    expect(profile.username).toBe('zcash');
  });
});

describe('lookupZcashMe status and field edges', () => {
  test.each([301, 403, 410, 429])(
    'Tests that a %i answer reads as network when Zcash.me answers with neither 200 nor 404',
    async status => {
      await expect(
        lookupZcashMe('zcash', { fetchImpl: answer(status, zcash) }),
      ).resolves.toEqual({ kind: 'network' });
    },
  );

  test('Tests that a link of 300 characters is kept and one of 301 is dropped when the profile lists both', () => {
    const at = (length: number) =>
      `https://p.example/${'a'.repeat(length - 'https://p.example/'.length)}`;
    const profile = profileOf(
      parseZcashMeProfile(
        {
          ...zcash,
          links: [
            { platform: 'Long', url: at(301) },
            { platform: 'Edge', url: at(300) },
          ],
        },
        'zcash',
      ),
    );
    expect(profile.links.map(l => l.platform)).toEqual(['Edge']);
    expect(profile.links[0].url).toHaveLength(300);
  });

  test('Tests that the display name, the platform and the label lose their edge spaces when the answer pads them', () => {
    const profile = profileOf(
      parseZcashMeProfile(
        {
          ...zcash,
          display_name: '  Alice  ',
          links: [
            { platform: ' X ', label: ' alice ', url: 'https://x.com/a' },
          ],
        },
        'zcash',
      ),
    );
    expect(profile.displayName).toBe('Alice');
    expect(profile.links[0]).toEqual({
      platform: 'X',
      label: 'alice',
      url: 'https://x.com/a',
    });
  });

  test('Tests that zero-width characters leave the display name and the link text. Hidden between letters, they could make a look-alike read as a known name.', () => {
    const profile = profileOf(
      parseZcashMeProfile(
        {
          ...zcash,
          display_name: 'Ali\u200bce\u200c\u200d\u2060\ufeff',
          links: [
            {
              platform: 'X\u200b',
              label: 'al\ufeffice',
              url: 'https://x.com/a',
            },
          ],
        },
        'zcash',
      ),
    );
    expect(profile.displayName).toBe('Alice');
    expect(profile.links).toEqual([
      { platform: 'X', label: 'alice', url: 'https://x.com/a' },
    ]);
  });

  test('Tests that other invisible characters leave the display name and the link text when a profile hides them between letters. Soft hyphens, invisible operators, tag characters and Hangul fillers draw nothing.', () => {
    const profile = profileOf(
      parseZcashMeProfile(
        {
          ...zcash,
          display_name: 'Al\u00adi\u2063c\u{e0041}e\u3164\u2028',
          links: [
            {
              platform: 'X\u2061',
              label: 'al\u115fi\uffa0ce\u2029',
              url: 'https://x.com/a',
            },
          ],
        },
        'zcash',
      ),
    );
    expect(profile.displayName).toBe('Alice');
    expect(profile.links).toEqual([
      { platform: 'X', label: 'alice', url: 'https://x.com/a' },
    ]);
  });

  test('Tests that accents stay in the display name when they are written as combining marks', () => {
    const profile = profileOf(
      parseZcashMeProfile({ ...zcash, display_name: 'Jose\u0301' }, 'zcash'),
    );
    expect(profile.displayName).toBe('Jose\u0301');
  });

  test('Tests that a display name of spaces and control characters reads as absent when nothing else is left', () => {
    const profile = profileOf(
      parseZcashMeProfile(
        { ...zcash, display_name: ' \u202e\u0007 ' },
        'zcash',
      ),
    );
    expect(profile.displayName).toBeUndefined();
  });

  test('Tests that a link whose url is not text is dropped when the profile lists it', () => {
    const profile = profileOf(
      parseZcashMeProfile(
        { ...zcash, links: [{ platform: 'X', url: 42 }] },
        'zcash',
      ),
    );
    expect(profile.links).toEqual([]);
  });

  test.each([[null], ['u1pay'], [7], [true]])(
    'Tests that the answer %j reads as network when it is not a JSON object',
    body => {
      expect(parseZcashMeProfile(body, 'zcash')).toEqual({ kind: 'network' });
    },
  );
});

test('Tests that the cache read gives nothing and asks no one when the name is one zcash.me cannot hold', () => {
  expect(peekZcashMe('a/b')).toBeUndefined();
  expect(peekZcashMe('')).toBeUndefined();
});
