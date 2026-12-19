/**
 * Defects in ZIP 321 parsing and ZNS resolution that the app had before this
 * fork. Each test fails on the code at 93dc58a. docs/UPSTREAM_BUGS.md maps
 * them to the screens.
 */
import { Base64 } from 'js-base64';
import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum, ServerType, remoteServer } from '@app/AppState';

jest.mock('@app/utils', () => ({
  __esModule: true,
  default: {
    isValidAddress: jest.fn(),
    isValidOrchardOrSaplingAddress: jest.fn(),
  },
}));

import parseZcashURI from '@app/uris/parseZcashURI';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { znsName } from '@app/uris/znsName';
import Utils from '@app/utils';

const mockIsValidAddress = Utils.isValidAddress as jest.Mock;
const mockShielded = Utils.isValidOrchardOrSaplingAddress as jest.Mock;

const mainnet: ServerType = remoteServer(
  'https://mainnet.lightwalletd.com:9067',
  ChainNameEnum.mainChainName,
);

const UA = 'u1recipientaddressfortests';
const T_ADDR = 't1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU';

beforeEach(() => {
  mockIsValidAddress.mockReset();
  mockIsValidAddress.mockResolvedValue({
    isValid: true,
    shieldedOnlyUA: '',
    reach: 'payable',
  });
  mockShielded.mockReset();
  mockShielded.mockImplementation(async (address: string) =>
    address.startsWith('u1'),
  );
});

describe('ZIP 321 payment requests', () => {
  test('Tests that the parser rejects the URI when it sets the amount twice. The app took the first amount and showed no error.', async () => {
    const r = await parseZcashURI(`zcash:${UA}?amount=1&amount=50`, mainnet);
    expect(r).toEqual({
      kind: 'error',
      errorKey: 'uris.duplicateparameter',
      param: 'amount',
    });
  });

  test('Tests that the parser rejects the URI when a value holds a broken percent escape. The app dropped that parameter and filled the rest.', async () => {
    const r = await parseZcashURI(`zcash:${UA}?amount=%ZZ`, mainnet);
    expect(r).toMatchObject({ kind: 'error', errorKey: 'uris.notvalidvalue' });
  });

  test('Tests that the parser rejects a memo in standard base64 when it holds a plus sign. The app read the plus as a space and filled in a shorter memo.', async () => {
    const memo = Base64.encode('>>>');
    expect(memo).toBe('Pj4+');
    const r = await parseZcashURI(`zcash:${UA}?memo=${memo}`, mainnet);
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.base64', param: memo });
  });

  test('Tests that the parser keeps a base64url memo without padding.', async () => {
    const r = await parseZcashURI(
      `zcash:${UA}?memo=${Base64.encodeURI('>>> ?')}`,
      mainnet,
    );
    expect(r).toMatchObject({
      kind: 'paymentTarget',
      target: { memoString: '>>> ?' },
    });
  });

  test('Tests that the parser rejects a memo one byte over the 511-byte limit when one of its letters takes two bytes. The app counted 511 letters and filled a memo that Send then flagged as too long.', async () => {
    const text = `${'a'.repeat(510)}é`;
    expect(Buffer.byteLength(text)).toBe(512);
    const r = await parseZcashURI(
      `zcash:${UA}?memo=${Base64.encodeURI(text)}`,
      mainnet,
    );
    expect(r).toEqual({
      kind: 'error',
      errorKey: 'uris.memo-too-long',
      param: 'memo',
    });
  });

  test('Tests that the parser rejects the URI when it puts a memo on a transparent address. The app filled the memo and Send erased it without a word.', async () => {
    const r = await parseZcashURI(
      `zcash:${T_ADDR}?amount=1&memo=${Base64.encodeURI('invoice 42')}`,
      mainnet,
    );
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.memo-not-allowed' });
  });

  test.each(['amount.01', 'amount.0', 'amount.x', 'amount.10000'])(
    'Tests that the parser rejects the parameter %s. ZIP 321 indexes run from 1 to 9999 with no leading zero, and the app read these as the first payment.',
    async name => {
      const r = await parseZcashURI(`zcash:${UA}?${name}=5`, mainnet);
      expect(r).toEqual({
        kind: 'error',
        errorKey: 'uris.notvalidparameter',
        param: name,
      });
    },
  );

  test('Tests that the parser accepts one payment that uses index 1. The app reported it as a request for several payments.', async () => {
    const r = await parseZcashURI(
      `zcash:?address.1=${UA}&amount.1=0.25`,
      mainnet,
    );
    expect(r).toMatchObject({
      kind: 'paymentTarget',
      target: { address: UA, amount: 0.25 },
    });
  });
});

describe('ZNS answers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    clearZnsCache();
  });

  test.each([
    ['a testnet address', 'utest1testnetaddress'],
    ['a number', 12345],
    ['text that is no address', 'see my profile'],
  ])(
    'Tests that a mainnet lookup fails when the indexer answers with %s. The app offered it as the address of the name.',
    async (_kind, address) => {
      jest
        .spyOn(ZNS.prototype, 'resolveName')
        .mockResolvedValue({ address } as never);
      await expect(
        resolveZnsName('maria.zec', ChainNameEnum.mainChainName),
      ).resolves.toEqual({ ok: false, reason: 'network' });
    },
  );
});

describe('Pasted names', () => {
  test.each([
    ['a closing full stop', 'maria.zec.'],
    ['a zero-width space in front', '\u200bmaria.zec'],
    ['an ideographic full stop', 'maria\u3002zec'],
  ])(
    'Tests that a name with %s reads as the name. The app read it as no name and showed an invalid address.',
    (_kind, text) => {
      expect(znsName(text)).toBe('maria');
    },
  );
});
