/**
 * ZNS resolution for the Send recipient field.
 *
 * The SDK itself is the auto-mock in `__mocks__/zcashname-sdk.js` (its real
 * CommonJS build cannot load under jest), so `resolveName` is steered per
 * test through the prototype.
 */
import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import {
  clearZnsCache,
  isSameZnsAlias,
  isZnsAlias,
  resolveZnsName,
} from '@app/uris/resolveZnsName';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import type { LookupTransport } from '@app/uris/lookupTransport';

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
  afterEach(() => {
    jest.restoreAllMocks();
    clearZnsCache();
  });

  it('answers the address a registered name points at', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: UA } as never);

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: UA,
      registrationUnread: true,
    });
  });

  it('strips the suffix before asking the indexer', async () => {
    const resolveName = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: UA } as never);

    await resolveZnsName('  ALICE.zcash ', ChainNameEnum.mainChainName);

    expect(resolveName).toHaveBeenCalledWith('alice');
  });

  // The suffix never reaches the indexer, so both forms are one lookup.
  it('asks for the same name whichever suffix was written', async () => {
    const resolveName = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: UA } as never);

    await resolveZnsName('  ALICE.zec ', ChainNameEnum.mainChainName);

    expect(resolveName).toHaveBeenCalledWith('alice');
  });

  it('Tests that an answer in capitals for the other network is refused when the name is looked up on mainnet. A testnet address never reaches a mainnet payment.', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: 'UTEST1TESTNET' } as never);

    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'network' });
  });

  it('reports an unregistered name as not-found', async () => {
    jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue(null as never);

    await expect(
      resolveZnsName('nobody.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
  });

  it('reports a registration without an address as not-found', async () => {
    jest.spyOn(ZNS.prototype, 'resolveName').mockResolvedValue({} as never);

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
  });

  it('never throws when the indexer does', async () => {
    jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'network' });
  });

  it('does not reach the indexer on regtest, which has none', async () => {
    const resolveName = jest.spyOn(ZNS.prototype, 'resolveName');

    await expect(
      resolveZnsName('alice.zcash', ChainNameEnum.regtestChainName),
    ).resolves.toEqual({ ok: false, reason: 'unsupported-chain' });
    expect(resolveName).not.toHaveBeenCalled();
  });

  it('does not reach the indexer for a name the protocol would refuse', async () => {
    const resolveName = jest.spyOn(ZNS.prototype, 'resolveName');

    await expect(
      resolveZnsName('al_ice.zcash', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
    expect(resolveName).not.toHaveBeenCalled();
  });

  it('Tests that a found name is answered from the cache when it is asked again', async () => {
    const resolveName = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: UA } as never);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    await resolveZnsName('ALICE.zcash', ChainNameEnum.mainChainName);

    expect(resolveName).toHaveBeenCalledTimes(1);
  });

  it('Tests that the indexer is asked again when the lookup is fresh', async () => {
    const resolveName = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockResolvedValue({ address: UA } as never);

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName, {
      fresh: true,
    });

    expect(resolveName).toHaveBeenCalledTimes(2);
  });

  it('Tests that a network failure is asked again on the next lookup', async () => {
    const resolveName = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockRejectedValue(new Error('ECONNREFUSED'));

    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);
    await resolveZnsName('alice.zec', ChainNameEnum.mainChainName);

    expect(resolveName).toHaveBeenCalledTimes(2);
  });

  it('Tests that a name found on mainnet is asked again on testnet when the wallet changes network. Each network answers with its own address.', async () => {
    const resolveName = jest
      .spyOn(ZNS.prototype, 'resolveName')
      .mockImplementation(async function (this: { network: string }) {
        return {
          address: this.network === 'mainnet' ? 'u1mainnet' : 'utest1testnet',
        } as never;
      });

    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'u1mainnet',
      registrationUnread: true,
    });
    await expect(
      resolveZnsName('alice.zec', ChainNameEnum.testChainName),
    ).resolves.toEqual({
      ok: true,
      address: 'utest1testnet',
      registrationUnread: true,
    });

    expect(resolveName).toHaveBeenCalledTimes(2);
  });
});

describe('isSameZnsAlias', () => {
  it('Tests that one name under either suffix and any case is the same registration', () => {
    expect(isSameZnsAlias('Pepe.zcash', 'pepe.zec')).toBe(true);
    expect(isSameZnsAlias('pepe.zec', 'pepa.zec')).toBe(false);
    expect(isSameZnsAlias('pepe', 'pepe')).toBe(false);
  });
});

describe('resolveZnsName over Nym', () => {
  const nymAnswer = (result: unknown): LookupTransport => ({
    route: 'nym',
    send: jest.fn(async () => ({
      kind: 'answered' as const,
      route: 'nym' as const,
      response: {
        status: 200,
        contentType: 'application/json',
        contentLength: 0,
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, result }),
      },
    })),
  });

  beforeEach(() => {
    clearZnsCache();
    setPrivateLookups(true);
  });

  afterAll(() => {
    setPrivateLookups(false);
    setLookupTransports();
  });

  test('Tests that a name nobody holds reads as not found when the indexer says so over Nym. The answer is cached and the second lookup sends nothing.', async () => {
    const nym = nymAnswer(null);
    setLookupTransports({ nym });
    const sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
    await expect(
      resolveZnsName('nobody.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
    await expect(
      resolveZnsName('nobody.zec', ChainNameEnum.mainChainName),
    ).resolves.toEqual({ ok: false, reason: 'not-found' });
    expect(nym.send).toHaveBeenCalledTimes(1);
    expect(sdkName).not.toHaveBeenCalled();
  });
});
