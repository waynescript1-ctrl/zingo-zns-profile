import { checkOwnName, selfCheckNames } from '@app/uris/nameSelfCheck';

const profile = (address: string, addressVerified = true) => ({
  kind: 'profile' as const,
  profile: { username: 'alice', address, addressVerified, links: [] },
});

const mine = jest.fn(async (address: string) => address.startsWith('u1mine'));

const deps = (
  zns: Parameters<typeof checkOwnName>[1]['resolve'],
  zcashMe: Parameters<typeof checkOwnName>[1]['lookup'],
) => ({ resolve: zns, lookup: zcashMe, isMine: mine });

describe('selfCheckNames', () => {
  test('Tests that a bare name, a .zcash alias and a .zec alias give the same names', () => {
    for (const text of ['alice', ' ALICE.zcash ', 'alice.zec']) {
      expect(selfCheckNames(text)).toEqual({
        alias: 'alice.zcash',
        username: 'alice',
      });
    }
  });

  test('Tests that a pasted name reads as the Send field reads it: zero-width edges, a wide dot and a closing dot give the same names', () => {
    for (const text of [
      '\u200balice.zcash\ufeff',
      'alice\uff0ezcash',
      'alice.zcash.',
      'Alice.ZEC\u3002',
    ]) {
      expect(selfCheckNames(text)).toEqual({
        alias: 'alice.zcash',
        username: 'alice',
      });
    }
  });

  test('Tests that a Zcash.me username outside the ZNS rule gets no alias', () => {
    expect(selfCheckNames('bob_x')).toEqual({ username: 'bob_x' });
  });

  test('Tests that a name with a look-alike or a path character gives no names', () => {
    for (const text of ['\u0430lice', '\u212Aelvin', 'a/b', '', 'a.b']) {
      expect(selfCheckNames(text)).toBeUndefined();
    }
  });
});

describe('checkOwnName', () => {
  beforeEach(() => mine.mockClear());

  test('Tests that Zcash.me gets no request and reads as off when the user turned the check off', async () => {
    const lookup = jest.fn();
    await expect(
      checkOwnName('alice', {
        resolve: async () => ({ ok: true, address: 'u1mine-a' }),
        lookup,
        isMine: mine,
        zcashMe: false,
      }),
    ).resolves.toEqual({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here' },
      zcashMe: { kind: 'off' },
    });
    expect(lookup).not.toHaveBeenCalled();
  });

  test('Tests that both registries read as here when both point to the wallet', async () => {
    await expect(
      checkOwnName(
        'alice',
        deps(
          async () => ({ ok: true, address: 'u1mine1' }),
          async () => profile('u1mine2'),
        ),
      ),
    ).resolves.toEqual({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here' },
      zcashMe: { kind: 'here', verified: true },
    });
  });

  test('Tests that ZNS reads as elsewhere when the name points to an address of another wallet', async () => {
    const check = await checkOwnName(
      'alice.zcash',
      deps(
        async () => ({ ok: true, address: 'u1other' }),
        async () => profile('u1mine', false),
      ),
    );
    expect(check).toMatchObject({
      zns: { kind: 'elsewhere' },
      zcashMe: { kind: 'here', verified: false },
    });
  });

  test('Tests that Zcash.me reads as elsewhere when the profile lists another address', async () => {
    const check = await checkOwnName(
      'alice',
      deps(
        async () => ({ ok: true, address: 'u1mine' }),
        async () => profile('u1other'),
      ),
    );
    expect(check).toMatchObject({
      zns: { kind: 'here' },
      zcashMe: { kind: 'elsewhere' },
    });
  });

  test('Tests that both registries read as not found and the wallet is never asked when nobody holds the name', async () => {
    const check = await checkOwnName(
      'alice',
      deps(
        async () => ({ ok: false, reason: 'not-found' }),
        async () => ({ kind: 'not-found' }),
      ),
    );
    expect(check).toMatchObject({
      zns: { kind: 'not-found' },
      zcashMe: { kind: 'not-found' },
    });
    expect(mine).not.toHaveBeenCalled();
  });

  test('Tests that a registry without an answer reads as no-answer', async () => {
    const check = await checkOwnName(
      'alice',
      deps(
        async () => ({ ok: false, reason: 'network' }),
        async () => ({ kind: 'network' }),
      ),
    );
    expect(check).toMatchObject({
      zns: { kind: 'no-answer' },
      zcashMe: { kind: 'no-answer' },
    });
  });

  test('Tests that a registry the mixnet could not reach reads as mixnet, apart from a plain no-answer, when private lookups are on', async () => {
    const check = await checkOwnName(
      'alice',
      deps(
        async () => ({ ok: false, reason: 'mixnet' }),
        async () => ({ kind: 'mixnet' }),
      ),
    );
    expect(check).toMatchObject({
      zns: { kind: 'mixnet' },
      zcashMe: { kind: 'mixnet' },
    });
    expect(mine).not.toHaveBeenCalled();
  });

  test('Tests that ZNS is never asked for a Zcash.me username outside the ZNS rule', async () => {
    const resolve = jest.fn();
    const check = await checkOwnName(
      'bob_x',
      deps(resolve, async () => profile('u1mine')),
    );
    expect(resolve).not.toHaveBeenCalled();
    expect(check).toMatchObject({
      zns: { kind: 'not-found' },
      zcashMe: { kind: 'here', verified: true },
    });
  });

  test('Tests that a name outside the safe rule asks no registry and reads as invalid', async () => {
    const resolve = jest.fn();
    const lookup = jest.fn();
    await expect(checkOwnName('a/b', deps(resolve, lookup))).resolves.toEqual({
      kind: 'error',
      errorKey: 'receive.checkname-invalid',
    });
    expect(resolve).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
  });
});
