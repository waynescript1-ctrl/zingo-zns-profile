/**
 * ZNS resolution for the Send recipient field.
 *
 * The SDK is the auto-mock in `__mocks__/zcashname-sdk.js`. Each test steers
 * `listAllRegistrations` through the prototype.
 */
import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import {
  clearZnsCache,
  isSameZnsAlias,
  isZnsAlias,
  resolveZnsName,
} from '@app/uris/resolveZnsName';

const UA = 'u1abcdefghijklmnopqrstuvwxyz0123456789';

describe('isZnsAlias', () => {
  it.each([
    'alice.zcash',
    'ALICE.ZCASH',
    '  bob123.zcash  ',
    'a.zcash',
    // Edge hands out names in this form, against the same registry: the
    // indexer is asked for the bare name either way.
    'alice.zec',
    'ALICE.ZEC',
    '  bob123.zec  ',
  ])('accepts %s', text => {
    expect(isZnsAlias(text)).toBe(true);
  });

  it.each([
    ['a bare name', 'alice'],
    ['a unified address', UA],
    ['an empty name', '.zcash'],
    ['an empty name under the other suffix', '.zec'],
    ['a name with symbols', 'al_ice.zcash'],
    ['a name over 62 characters', `${'a'.repeat(63)}.zcash`],
    ['nothing', ''],
    // The list of suffixes is closed on purpose: one nobody issues is a
    // mistyped address, and resolving it would hand back someone else's.
    ['a suffix nobody issues', 'alice.zzzzzzzzzzz'],
    ['a domain', 'alice.com'],
    ['both suffixes at once', 'alice.zcash.zec'],
  ])('rejects %s', (_label, text) => {
    expect(isZnsAlias(text)).toBe(false);
  });
});

describe('resolveZnsName', () => {
  const registry = (count: number, from = 0) =>
    Array.from({ length: count }, (_, i) => ({
      name: `name${from + i}`,
      address: `u1name${from + i}`,
    })) as never;

  const listing = (registrations: unknown) =>
    jest
      .spyOn(ZNS.prototype, 'listAllRegistrations')
      .mockResolvedValue(registrations as never);

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    clearZnsCache();
  });

  it('Tests that the address of a registered name is answered when the registry holds it', async () => {
    listing([{ name: 'alice', address: UA }]);

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: UA });
  });

  it('Tests that the name is found when it is typed in mixed case with spaces around it', async () => {
    listing([{ name: 'alice', address: UA }]);

    await expect(
      resolveZnsName('  ALICE.zcash ', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: UA });
  });

  it('Tests that one registration is found when the name is written with either suffix', async () => {
    listing([{ name: 'alice', address: UA }]);

    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: UA });
    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: UA });
  });

  it('Tests that the name never reaches the indexer when it is resolved. The registry is asked for by page only.', async () => {
    const resolveName = jest.spyOn(ZNS.prototype, 'resolveName');
    const list = listing([{ name: 'alice', address: UA }]);

    await resolveZnsName('alice.zcash', ChainNameEnum.mainChainName);

    expect(resolveName).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledWith(500, 0);
    expect(JSON.stringify(list.mock.calls)).not.toContain('alice');
  });

  it('Tests that an unregistered name is reported as not-found when the registry lacks it', async () => {
    listing([{ name: 'alice', address: UA }]);

    await expect(
      resolveZnsName('nobody.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
  });

  it('Tests that a registration is reported as not-found when it has no address', async () => {
    listing([{ name: 'alice' }]);

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
  });

  it('Tests that a network failure comes back when the indexer throws', async () => {
    jest
      .spyOn(ZNS.prototype, 'listAllRegistrations')
      .mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'network' });
  });

  it('Tests that a network failure comes back when the download outlasts 5 s', async () => {
    jest.useFakeTimers();
    jest
      .spyOn(ZNS.prototype, 'listAllRegistrations')
      .mockReturnValue(new Promise(() => {}));

    const lookup = resolveZnsName('alice.zcash', ChainNameEnum.mainChainName);
    await jest.advanceTimersByTimeAsync(5000);

    await expect(lookup).resolves.toEqual({ ok: false, reason: 'network' });
  });

  it('Tests that the indexer is left alone when the chain is regtest, which has no indexer', async () => {
    const list = jest.spyOn(ZNS.prototype, 'listAllRegistrations');

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.regtestChainName),
    ).resolves.toEqual({ ok: false, reason: 'unsupported-chain' });
    expect(list).not.toHaveBeenCalled();
  });

  it('Tests that the indexer is left alone when the protocol would refuse the name', async () => {
    const list = jest.spyOn(ZNS.prototype, 'listAllRegistrations');

    await expect(
      resolveZnsName('al_ice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
    expect(list).not.toHaveBeenCalled();
  });

  it('Tests that paging stops when a page comes back shorter than the page size', async () => {
    const list = jest
      .spyOn(ZNS.prototype, 'listAllRegistrations')
      .mockResolvedValueOnce(registry(500))
      .mockResolvedValueOnce(registry(500, 500))
      .mockResolvedValueOnce(registry(3, 1000));

    await expect(
      resolveZnsName('name1002.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: 'u1name1002' });
    expect(list.mock.calls).toEqual([
      [500, 0],
      [500, 500],
      [500, 1000],
    ]);
  });

  it('Tests that a network failure comes back when the registry fills all 40 pages. The name stays on the device.', async () => {
    const resolveName = jest.spyOn(ZNS.prototype, 'resolveName');
    const list = listing(registry(500));

    await expect(
      resolveZnsName('name1.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'network' });
    expect(list).toHaveBeenCalledTimes(40);
    expect(resolveName).not.toHaveBeenCalled();
  });

  it('Tests that concurrent lookups share one download when they start together', async () => {
    const list = listing([{ name: 'alice', address: UA }]);

    const answers = await Promise.all([
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
      resolveZnsName('bob.zcash', ChainNameEnum.mainChainName),
    ]);

    expect(answers).toEqual([
      { ok: true, address: UA },
      { ok: false, reason: 'not-found' },
    ]);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('Tests that a name is answered from the cached registry when it is asked again', async () => {
    const list = listing([{ name: 'alice', address: UA }]);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    await resolveZnsName('ALICE.zcash', ChainNameEnum.mainChainName);
    await resolveZnsName('nobody.zcash', ChainNameEnum.mainChainName);

    expect(list).toHaveBeenCalledTimes(1);
  });

  it('Tests that the registry is downloaded again when the cache is five minutes old', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(0);
    const list = listing([{ name: 'alice', address: UA }]);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    now.mockReturnValue(5 * 60 * 1000);
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);

    expect(list).toHaveBeenCalledTimes(2);
  });

  it('Tests that each chain keeps its own registry when both are asked', async () => {
    const list = listing([{ name: 'alice', address: UA }]);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    await resolveZnsName('alice.zec', ChainNameEnum.testChainName);

    expect(list).toHaveBeenCalledTimes(2);
  });

  it('Tests that a fresh lookup reuses the registry when it is under 60 s old. Typing a name and opening the review make one download.', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const list = listing([{ name: 'alice', address: UA }]);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    now.mockReturnValue(1_000_000 + 60 * 1000 - 1);
    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName, { fresh: true }),
    ).resolves.toEqual({ ok: true, address: UA });

    expect(list).toHaveBeenCalledTimes(1);
  });

  it('Tests that a fresh lookup downloads the registry again when it is 60 s old. A change made a minute ago shows.', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const list = jest
      .spyOn(ZNS.prototype, 'listAllRegistrations')
      .mockResolvedValueOnce([{ name: 'alice', address: UA }] as never)
      .mockResolvedValueOnce([{ name: 'alice', address: 'u1moved' }] as never);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    now.mockReturnValue(1_000_000 + 60 * 1000);

    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName, { fresh: true }),
    ).resolves.toEqual({ ok: true, address: 'u1moved' });
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('Tests that a plain lookup keeps using the registry a fresh lookup downloaded', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const list = jest
      .spyOn(ZNS.prototype, 'listAllRegistrations')
      .mockResolvedValueOnce([{ name: 'alice', address: UA }] as never)
      .mockResolvedValueOnce([{ name: 'alice', address: 'u1moved' }] as never);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    now.mockReturnValue(1_000_000 + 2 * 60 * 1000);
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName, {
      fresh: true,
    });

    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: 'u1moved' });
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('Tests that concurrent fresh and plain lookups share one download', async () => {
    const list = listing([{ name: 'alice', address: UA }]);

    const answers = await Promise.all([
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName, { fresh: true }),
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName, {
        fresh: true,
      }),
    ]);

    expect(answers).toEqual([
      { ok: true, address: UA },
      { ok: true, address: UA },
      { ok: true, address: UA },
    ]);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('Tests that a failed download is retried on the next lookup', async () => {
    const list = jest
      .spyOn(ZNS.prototype, 'listAllRegistrations')
      .mockRejectedValueOnce(new Error('ECONNREFUSED'))
      .mockResolvedValueOnce([{ name: 'alice', address: UA }] as never);

    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'network' });
    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: true, address: UA });
    expect(list).toHaveBeenCalledTimes(2);
  });
});

describe('isSameZnsAlias', () => {
  it('Tests that one name under either suffix and any case is the same registration', () => {
    expect(isSameZnsAlias('Pepe.zcash', 'pepe.zec')).toBe(true);
    expect(isSameZnsAlias('pepe.zec', 'pepa.zec')).toBe(false);
    expect(isSameZnsAlias('pepe', 'pepe')).toBe(false);
  });
});
