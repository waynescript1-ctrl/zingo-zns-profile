import { Base64 } from 'js-base64';
import { ChainNameEnum, ServerType, remoteServer } from '@app/AppState';

// Mock Utils so the parser's `Utils.isValidAddress` call resolves to a
// controllable result without dragging the native RPC bridge into Jest.
jest.mock('@app/utils', () => ({
  __esModule: true,
  default: {
    isValidAddress: jest.fn(),
    isValidOrchardOrSaplingAddress: jest.fn(async () => true),
  },
}));

import parseZcashURI from '@app/uris/parseZcashURI';
import Utils from '@app/utils';

const mockIsValidAddress = Utils.isValidAddress as jest.Mock;

const mainnetServer: ServerType = remoteServer(
  'https://mainnet.lightwalletd.com:9067',
  ChainNameEnum.mainChainName,
);

const VALID_ADDR = 't1validAddrPlaceholderForUnitTestsOnly';
const INVALID_ADDR = 'not-an-address';

// Audit Issue H — a failure result carries no target at all, so callers
// cannot prefill Send state with attacker-controlled values from a
// malformed URI. Audit Issue R — the parser fails fast and reports an
// ErrorKey, never locale prose.
describe('parseZcashURI — Issue H: failures carry no target', () => {
  beforeEach(() => {
    mockIsValidAddress.mockReset();
    mockIsValidAddress.mockResolvedValue({
      isValid: true,
      shieldedOnlyUA: '',
      reach: 'payable' as const,
    });
  });

  test('valid path-as-address → paymentTarget populated', async () => {
    const r = await parseZcashURI(`zcash:${VALID_ADDR}`, mainnetServer);
    expect(r).toMatchObject({
      kind: 'paymentTarget',
      target: { address: VALID_ADDR },
    });
  });

  test('valid address + amount + memo → all populated', async () => {
    const memoB64 = Base64.encodeURI('hello');
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?amount=0.1&memo=${memoB64}`,
      mainnetServer,
    );
    expect(r).toMatchObject({
      kind: 'paymentTarget',
      target: { address: VALID_ADDR, amount: 0.1, memoString: 'hello' },
    });
  });

  test('invalid path-as-address → error, and no target key at all', async () => {
    mockIsValidAddress.mockResolvedValue({
      isValid: false,
      shieldedOnlyUA: '',
      reach: 'payable' as const,
    });
    const r = await parseZcashURI(`zcash:${INVALID_ADDR}`, mainnetServer);
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.notvalid' });
    expect(Object.keys(r)).not.toContain('target');
  });

  test('invalid query-string address → error', async () => {
    mockIsValidAddress.mockResolvedValue({
      isValid: false,
      shieldedOnlyUA: '',
      reach: 'payable' as const,
    });
    const r = await parseZcashURI(
      `zcash:?address=${INVALID_ADDR}`,
      mainnetServer,
    );
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.notvalid' });
  });

  test('negative amount → amount error with the offending value', async () => {
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?amount=-1`,
      mainnetServer,
    );
    expect(r).toEqual({
      kind: 'error',
      errorKey: 'uris.amount',
      param: '-1',
    });
  });

  test('amount above 21,000,000 cap → amount error', async () => {
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?amount=21000001`,
      mainnetServer,
    );
    expect(r).toMatchObject({ kind: 'error', errorKey: 'uris.amount' });
  });

  test('unknown parameter → noparameter error naming it', async () => {
    const r = await parseZcashURI(`zcash:${VALID_ADDR}?foo=bar`, mainnetServer);
    expect(r).toEqual({
      kind: 'error',
      errorKey: 'uris.noparameter',
      param: 'foo',
    });
  });

  test('duplicate address (path + query both set address) → error', async () => {
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?address=${VALID_ADDR}`,
      mainnetServer,
    );
    expect(r).toEqual({
      kind: 'error',
      errorKey: 'uris.duplicateparameter',
      param: 'address',
    });
  });

  test('extra-dotted parameter (address.1.2) → error', async () => {
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?address.1.2=${VALID_ADDR}`,
      mainnetServer,
    );
    expect(r).toEqual({
      kind: 'error',
      errorKey: 'uris.notvalidparameter',
      param: 'address.1.2',
    });
  });

  test('empty URI → baduri error', async () => {
    const r = await parseZcashURI('', mainnetServer);
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.baduri' });
  });

  test('non-zcash protocol → baduri error', async () => {
    const r = await parseZcashURI(`bitcoin:${VALID_ADDR}`, mainnetServer);
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.baduri' });
  });

  test('zcash: without address but with amount → noaddress error', async () => {
    const r = await parseZcashURI('zcash:?amount=1', mainnetServer);
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.noaddress' });
  });

  test.each(['1,5', '12.5ZEC', '1e2', '1 000', '0x10', '.5', '1.', '+1'])(
    'Tests that the parser rejects the URI when the amount is %s.',
    async amount => {
      const r = await parseZcashURI(
        `zcash:${VALID_ADDR}?amount=${encodeURIComponent(amount)}`,
        mainnetServer,
      );
      expect(r).toEqual({
        kind: 'error',
        errorKey: 'uris.amount',
        param: amount,
      });
    },
  );

  test('Tests that the parser rejects the URI when the amount has nine decimals.', async () => {
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?amount=0.123456789`,
      mainnetServer,
    );
    expect(r).toMatchObject({ kind: 'error', errorKey: 'uris.amount' });
  });

  test.each([
    ['1', 1],
    ['0.5', 0.5],
    ['0.00000001', 0.00000001],
    ['21000000', 21000000],
  ])(
    'Tests that the parser keeps the amount when it is the decimal %s.',
    async (amount, zec) => {
      const r = await parseZcashURI(
        `zcash:${VALID_ADDR}?amount=${amount}`,
        mainnetServer,
      );
      expect(r).toMatchObject({
        kind: 'paymentTarget',
        target: { amount: zec },
      });
    },
  );
});

describe('parseZcashURI — requests with several payments', () => {
  beforeEach(() => {
    mockIsValidAddress.mockReset();
    mockIsValidAddress.mockResolvedValue({
      isValid: true,
      shieldedOnlyUA: '',
      reach: 'payable' as const,
    });
  });

  test('Tests that the parser rejects the URI when it holds a second, indexed payment.', async () => {
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?amount=1&address.1=${VALID_ADDR}&amount.1=2`,
      mainnetServer,
    );
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.multiple-payments' });
  });

  test('Tests that the parser rejects the URI when every address is a query parameter. The ZIP 321 multi-payment form puts the first address in `address`, not the path.', async () => {
    const memoB64 = Base64.encodeURI('hello');
    const r = await parseZcashURI(
      `zcash:?address=${VALID_ADDR}&amount=1&memo=${memoB64}&address.1=${VALID_ADDR}&amount.1=2&address.2=${VALID_ADDR}&amount.2=3`,
      mainnetServer,
    );
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.multiple-payments' });
  });

  test('Tests that the parser rejects the URI when every payment carries an index from 1. No payment of the request is returned.', async () => {
    const r = await parseZcashURI(
      `zcash:?address.1=${VALID_ADDR}&amount.1=1&address.2=${VALID_ADDR}&amount.2=2`,
      mainnetServer,
    );
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.multiple-payments' });
  });

  test('Tests that the parser rejects the URI when a second payment has only an amount.', async () => {
    const r = await parseZcashURI(
      `zcash:${VALID_ADDR}?amount=1&amount.1=2`,
      mainnetServer,
    );
    expect(r).toEqual({ kind: 'error', errorKey: 'uris.multiple-payments' });
  });
});

describe('parseZcashURI memo text', () => {
  const UA_ADDR = 'u1validUnifiedAddressPlaceholder';

  beforeEach(() => {
    mockIsValidAddress.mockResolvedValue({ isValid: true });
  });

  test.each([
    ['a right-to-left override', 'pay \u202Eexe.txt'],
    ['a left-to-right isolate', 'a\u2066b\u2069'],
    ['a zero-width space', 'ali\u200Bce'],
    ['a word joiner', 'a\u2060b'],
    ['a byte order mark', '\uFEFFmemo'],
    ['tag characters', 'pay\u{E0069}\u{E0067}\u{E006E}ore'],
    ['an invisible plus', 'a\u2064b'],
    ['a Mongolian vowel separator', 'a\u180Eb'],
    ['a Hangul filler', 'a\u3164b'],
    ['a line separator', 'a\u2028b'],
    ['a paragraph separator', 'a\u2029b'],
    ['a right-to-left mark', 'pay 1\u200F00 ZEC'],
    ['a left-to-right mark', 'a\u200Eb'],
  ])(
    'Tests that the parser rejects the URI when the memo holds %s.',
    async (_label, memo) => {
      const r = await parseZcashURI(
        `zcash:${UA_ADDR}?amount=1&memo=${Base64.encodeURI(memo)}`,
        mainnetServer,
      );
      expect(r).toEqual({
        kind: 'error',
        errorKey: 'uris.memo-hidden-text',
      });
    },
  );

  test('Tests that the parser keeps a memo in Persian with a zero-width non-joiner.', async () => {
    const memo = '\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645';
    const r = await parseZcashURI(
      `zcash:${UA_ADDR}?amount=1&memo=${Base64.encodeURI(memo)}`,
      mainnetServer,
    );
    expect(r).toMatchObject({
      kind: 'paymentTarget',
      target: { memoString: memo },
    });
  });

  test('Tests that the parser keeps a memo with a soft hyphen copied from the web as it is.', async () => {
    const memo = 'invoice for consul\u00ADting';
    const r = await parseZcashURI(
      `zcash:${UA_ADDR}?amount=1&memo=${Base64.encodeURI(memo)}`,
      mainnetServer,
    );
    expect(r).toMatchObject({
      kind: 'paymentTarget',
      target: { memoString: memo },
    });
  });

  test('Tests that the parser keeps a memo with an emoji joined by a zero-width joiner.', async () => {
    const memo = 'family \u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    const r = await parseZcashURI(
      `zcash:${UA_ADDR}?amount=1&memo=${Base64.encodeURI(memo)}`,
      mainnetServer,
    );
    expect(r).toMatchObject({
      kind: 'paymentTarget',
      target: { memoString: memo },
    });
  });
});

describe('A request with a ZNS name for its address', () => {
  beforeEach(() => {
    mockIsValidAddress.mockImplementation(async (address: string) => ({
      isValid: address === VALID_ADDR,
      shieldedOnlyUA: '',
      reach: 'payable' as const,
    }));
  });

  test.each([
    ['in the path', 'zcash:maria.zec?amount=7&memo=SGk'],
    ['in the path, as .zcash in capitals', 'zcash:Maria.ZCASH?amount=7'],
    ['as the address parameter', 'zcash:?address=maria.zec&amount=7'],
    [
      'as the second payment',
      `zcash:?address=${VALID_ADDR}&amount=1&address.1=maria.zec&amount.1=7`,
    ],
  ])(
    'Tests that a request with the name %s is refused with the name-not-address error and carries no target',
    async (_where, uri) => {
      const r = await parseZcashURI(uri, mainnetServer);
      expect(r).toEqual({ kind: 'error', errorKey: 'uris.name-not-address' });
    },
  );

  test.each([
    ['a bare word', 'zcash:maria?amount=7'],
    ['a broken address', 'zcash:u1broken?amount=7'],
  ])(
    'Tests that a request with %s for its address keeps the not-valid error',
    async (_what, uri) => {
      const r = await parseZcashURI(uri, mainnetServer);
      expect(r).toEqual({ kind: 'error', errorKey: 'uris.notvalid' });
    },
  );
});
