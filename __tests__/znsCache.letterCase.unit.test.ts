import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import {
  clearZnsCache,
  resolveZnsName,
  znsAnsweredAt,
} from '@app/uris/resolveZnsName';
import { setLocalRegistry } from '@app/uris/znsRegistry';

const MARIA = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const MAIN = ChainNameEnum.mainChainName;

const sdkAnswer = {
  name: 'maria',
  address: MARIA,
  txid: 'c'.repeat(64),
  height: 3_100_000,
  lastAction: 'claim',
} as never;

let sdkName: jest.SpyInstance;

beforeEach(() => {
  jest.restoreAllMocks();
  clearZnsCache();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(false);
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
});

describe('Letter case and suffix of a typed name', () => {
  test('Tests that MARIA.ZEC, Maria.Zcash and maria.zec give the same answer when asked one after another. The indexer gets one request, for maria.', async () => {
    sdkName.mockResolvedValue(sdkAnswer);
    const answers = [];
    for (const typed of ['MARIA.ZEC', 'Maria.Zcash', 'maria.zec']) {
      answers.push(await resolveZnsName(typed, MAIN));
    }
    expect(answers).toEqual([
      expect.objectContaining({ ok: true, address: MARIA }),
      expect.objectContaining({ ok: true, address: MARIA }),
      expect.objectContaining({ ok: true, address: MARIA }),
    ]);
    expect(sdkName).toHaveBeenCalledTimes(1);
    expect(sdkName.mock.calls[0][0]).toBe('maria');
  });

  test('Tests that every spelling of the name reads the same answer time when one spelling was asked. The time comes from one cache entry.', async () => {
    sdkName.mockResolvedValue(sdkAnswer);
    await resolveZnsName('Maria.Zcash', MAIN);
    const at = znsAnsweredAt('maria.zec', MAIN);
    expect(at).toBeDefined();
    expect(znsAnsweredAt('MARIA.ZEC', MAIN)).toBe(at);
    expect(znsAnsweredAt('maria.zcash', MAIN)).toBe(at);
  });

  test('Tests that a text that is no name has no answer time when a name next to it was answered. No request leaves for it.', async () => {
    sdkName.mockResolvedValue(sdkAnswer);
    await resolveZnsName('maria.zec', MAIN);
    expect(znsAnsweredAt('maria.zec', MAIN)).toBeDefined();
    expect(znsAnsweredAt('maria..zec', MAIN)).toBeUndefined();
    expect(znsAnsweredAt('', MAIN)).toBeUndefined();
    expect(sdkName).toHaveBeenCalledTimes(1);
  });

  test('Tests that a fresh check of one spelling replaces the answer for all spellings when the name moved. The next plain lookup of another spelling sends no request.', async () => {
    const MOVED = MARIA.replace(/q+$/, m => 'p'.repeat(m.length));
    sdkName
      .mockResolvedValueOnce(sdkAnswer)
      .mockResolvedValueOnce({ ...(sdkAnswer as object), address: MOVED });
    await resolveZnsName('maria.zec', MAIN);
    await resolveZnsName('MARIA.ZCASH', MAIN, { fresh: true });
    await expect(resolveZnsName('Maria.Zec', MAIN)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: MOVED }),
    );
    expect(sdkName).toHaveBeenCalledTimes(2);
  });
});
