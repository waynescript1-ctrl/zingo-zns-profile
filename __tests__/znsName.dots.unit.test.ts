const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { parseTypedName, znsName } from '@app/uris/znsName';
import { clearRegistry, setLocalRegistry } from '@app/uris/znsRegistry';

const fetchMock = jest.fn();
const realFetch = global.fetch;

const MISPLACED_DOTS = [
  ['maria..zec', 'two dots between the name and the suffix'],
  ['.zec', 'a suffix with no name'],
  ['.zcash', 'the long suffix with no name'],
  ['.maria.zec', 'a leading dot'],
  ['..maria.zec', 'two leading dots'],
  ['maria.zec..', 'two closing dots'],
  ['maria..', 'a bare name with two closing dots'],
  ['.', 'a dot alone'],
  ['..', 'two dots alone'],
  ['...zec', 'three dots before the suffix'],
  ['ma.ria.zec', 'a dot inside the name'],
];

let sdkName: jest.SpyInstance;

beforeAll(() => {
  global.fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
  setLocalRegistry(false);
  setPrivateLookups(false);
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearRegistry();
  setLookupTransports();
  setPrivateLookups(false);
  setLocalRegistry(false);
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
});

describe('A name with a misplaced dot', () => {
  test.each(MISPLACED_DOTS)(
    'Tests that the Send field reads %j as no name when it holds %s.',
    text => {
      expect(parseTypedName(text)).toEqual({ kind: 'none' });
      expect(znsName(text)).toBeNull();
    },
  );

  test.each(MISPLACED_DOTS)(
    'Tests that a lookup of %j sends no request on clearnet when it holds %s. It answers not-found.',
    async text => {
      expect(await resolveZnsName(text, ChainNameEnum.mainChainName)).toEqual({
        ok: false,
        reason: 'not-found',
      });
      expect(sdkName).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockMixnetHttp).not.toHaveBeenCalled();
    },
  );

  test.each(MISPLACED_DOTS)(
    'Tests that a lookup of %j sends no request over Nym when it holds %s.',
    async text => {
      setPrivateLookups(true);
      await resolveZnsName(text, ChainNameEnum.mainChainName);
      expect(sdkName).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockMixnetHttp).not.toHaveBeenCalled();
    },
  );

  test.each(MISPLACED_DOTS)(
    'Tests that a lookup of %j downloads no registry when it holds %s and Match names locally is on.',
    async text => {
      setLocalRegistry(true);
      await resolveZnsName(text, ChainNameEnum.mainChainName);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockMixnetHttp).not.toHaveBeenCalled();
    },
  );
});

describe('A name with one closing dot', () => {
  test.each([
    ['maria.zec.', 'maria.zec'],
    ['maria.zcash.', 'maria.zcash'],
    ['maria.', 'maria.zec'],
  ])(
    'Tests that %j is looked up as %j when one dot closes it. The dot of a fully qualified name is dropped.',
    (text, alias) => {
      expect(parseTypedName(text)).toEqual({ kind: 'alias', alias });
    },
  );
});
