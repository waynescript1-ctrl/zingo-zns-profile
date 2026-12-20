jest.mock('@app/utils', () => ({
  __esModule: true,
  default: {
    isValidAddress: jest.fn(async () => ({
      isValid: true,
      shieldedOnlyUA: '',
      reach: 'payable',
    })),
    isValidOrchardOrSaplingAddress: jest.fn(async () => true),
  },
}));

import { Buffer } from 'buffer';
import {
  ChainNameEnum,
  ValueTransferKindEnum,
  remoteServer,
  type ValueTransferType,
} from '@app/AppState';
import parseZcashURI from '@app/uris/parseZcashURI';
import {
  ADDRESS_REPLY_ZATS,
  ZNS_TREASURY,
  ZNS_VIEWING_KEY,
  checkAvailability,
  claimMemo,
  claimState,
  isRequestAddress,
  openChallenges,
  otpMemo,
  parseOtpMemo,
  parseRequestMemo,
  parseZnsStatus,
  priceUsd,
  quoteZats,
  registrableName,
  sentRequests,
  treasuryPayment,
  treasuryUri,
  unansweredClaim,
  updateMemo,
  zecText,
} from '@app/uris/znsRegister';
import type { LookupResponse } from '@app/uris/lookupTransport';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';

// zcashme/zns-resolver b5a1ccb, sdk/typescript/test/memo.test.ts: a mainnet
// UA with Orchard, Sapling and transparent receivers, and the testnet treasury.
const UA =
  'u1d398kq0gfmegkvn0c57zmvq7gcnhxs6g3chfewlxq2yzhdjpx7uk3h80qgku5ygtyr9m7y6swgqe3pqdleu5uvwmangjj8yk7s5j0u78frtw9y9y5lx4c0x3cp054m9nl274xynwf5ad2uah7afyu4wgu3mwg5xvq4zmrdcplt8uqeqqw4vu4kdwngzvsn7gtdwtx3whkwt4z20pr0k';
const TESTNET_UA = ZNS_TREASURY.testnet;

const answered = (body: unknown, status = 200): LookupResponse => ({
  status,
  contentType: 'application/json',
  contentLength: 0,
  body: JSON.stringify(body),
});

const vt = (
  kind: ValueTransferKindEnum,
  address: string,
  memo: string,
  time: number,
  txid = 'a'.repeat(64),
): ValueTransferType => ({
  txid,
  kind,
  confirmations: 1,
  blockheight: 1,
  time,
  address,
  amount: 0.001,
  memos: [memo],
  status: 'confirmed' as RPCValueTransfersStatusEnum,
});

describe('ZNS request memos', () => {
  test('Tests that the memos match the SDK 0.19.0 vectors byte for byte when built from the same input.', () => {
    const cases: [string, string][] = [
      [
        claimMemo({ name: 'alice', ua: UA, term: 'forever' }),
        `ZNS:claim:forever:alice:${UA}`,
      ],
      [
        claimMemo({ name: 'alice', ua: UA, term: { years: 12 } }),
        `ZNS:claim:12y:alice:${UA}`,
      ],
      [
        claimMemo({
          name: 'alice',
          ua: UA,
          term: 'forever',
          accessCode: '004206',
        }),
        `ZNS:claim:004206:forever:alice:${UA}`,
      ],
      [updateMemo({ name: 'alice', ua: UA }), `ZNS:update:none:alice:${UA}`],
      [
        updateMemo({ name: 'alice', ua: UA, term: 'forever' }),
        `ZNS:update:forever:alice:${UA}`,
      ],
      [
        otpMemo({ code: '417293', name: 'alice', action: 'update', ua: UA }),
        `ZNS:otp:417293:alice:update:${UA}`,
      ],
    ];
    for (const [built, expected] of cases) {
      expect(Buffer.from(built, 'utf8')).toEqual(Buffer.from(expected, 'utf8'));
    }
  });

  test('Tests that a testnet unified address is accepted when it has a length and checksum the mint takes.', () => {
    expect(isRequestAddress(TESTNET_UA, 'testnet')).toBe(true);
    expect(
      claimMemo({ name: 'alice', ua: TESTNET_UA, term: { years: 1 } }),
    ).toBe(`ZNS:claim:1y:alice:${TESTNET_UA}`);
  });

  test('Tests that building throws when the input is one the mint refuses. The SDK refuses the same inputs.', () => {
    const ok = { name: 'alice', ua: UA, term: 'forever' as const };
    expect(() => claimMemo({ ...ok, accessCode: '4206' })).toThrow(
      /six digits/,
    );
    expect(() => claimMemo({ ...ok, name: 'INVALID' })).toThrow(/name/);
    for (const years of [0, 100, 1.5]) {
      expect(() => claimMemo({ ...ok, term: { years } })).toThrow(/term/);
    }
    const typo = UA.slice(0, 50) + (UA[50] === 'q' ? 'p' : 'q') + UA.slice(51);
    for (const ua of [
      UA.slice(0, -1),
      `${UA}q`,
      UA.toUpperCase(),
      typo,
      't1abc',
      '',
    ]) {
      expect(() => claimMemo({ ...ok, ua })).toThrow(/unified address/);
    }
  });

  test('Tests that a request memo reads back to the request that built it when parsed, padding included.', () => {
    const memo = claimMemo({ name: 'alice', ua: UA, term: { years: 2 } });
    expect(parseRequestMemo(memo + '\0'.repeat(8))).toEqual({
      action: 'claim',
      name: 'alice',
      ua: UA,
      term: { years: 2 },
    });
    expect(parseRequestMemo(updateMemo({ name: 'alice', ua: UA }))).toEqual({
      action: 'update',
      name: 'alice',
      ua: UA,
    });
    expect(parseRequestMemo(`ZNS:claim:none:alice:${UA}`)).toBeUndefined();
    expect(parseRequestMemo(`ZNS:claim:1y:alice:${UA}:extra`)).toBeUndefined();
    expect(parseRequestMemo('hello')).toBeUndefined();
    expect(parseOtpMemo(`ZNS:otp:417293:alice:list:${UA}`)).toBeUndefined();
  });
});

describe('names to register', () => {
  test('Tests that a typed name reads as the bare lower-case name when it has a suffix or capitals.', () => {
    expect(registrableName(' Alice.ZEC ')).toEqual({
      kind: 'name',
      name: 'alice',
    });
    expect(registrableName('alice.zcash')).toEqual({
      kind: 'name',
      name: 'alice',
    });
  });

  test('Tests that a name is refused when Send could not read it back. Each case gives its reason.', () => {
    expect(registrableName('')).toEqual({ kind: 'refused', why: 'empty' });
    expect(registrableName('al-ice')).toEqual({
      kind: 'refused',
      why: 'characters',
    });
    expect(registrableName('аlice')).toEqual({
      kind: 'refused',
      why: 'characters',
    });
    expect(registrableName('a.b.zec')).toEqual({
      kind: 'refused',
      why: 'characters',
    });
    expect(registrableName('a'.repeat(63))).toEqual({
      kind: 'refused',
      why: 'length',
    });
    expect(registrableName('t1alice')).toEqual({
      kind: 'refused',
      why: 'address',
    });
  });
});

describe('prices and the payment request', () => {
  test('Tests that the dollar price follows the mint table when the name length and term change.', () => {
    expect(priceUsd('a', { years: 1 })).toBe(12_480);
    expect(priceUsd('alice', { years: 2 })).toBe(376);
    expect(priceUsd('zingoregister', { years: 1 })).toBe(18);
    expect(priceUsd('zingoregister', 'forever')).toBe(72);
  });

  test('Tests that a quote covers the mint price at the same rate when the margin is added.', () => {
    const rate = Math.ceil(100_000_000 / 669.12);
    const mint = 18 * rate;
    const quote = quoteZats(18, 669.12);
    expect(quote).toBeGreaterThan(mint);
    expect(quote).toBeLessThan(mint * 1.04);
    expect(() => quoteZats(18, 0)).toThrow(/price/);
  });

  test('Tests that the ZEC text drops trailing zeros when the amount has a fraction.', () => {
    expect(zecText(100_000_000)).toBe('1');
    expect(zecText(150_000_000)).toBe('1.5');
    expect(zecText(1)).toBe('0.00000001');
    expect(zecText(ADDRESS_REPLY_ZATS)).toBe('0.0001');
  });

  test('Tests that the treasury request matches the SDK buildZip321Uri output and opens in Send with the same memo.', async () => {
    const memo = `ZNS:claim:1y:zingoregister:${TESTNET_UA}`;
    const uri = treasuryUri('testnet', memo, 2_700_000);
    expect(uri).toBe(
      `zcash:${TESTNET_UA}?amount=0.027&memo=Wk5TOmNsYWltOjF5OnppbmdvcmVnaXN0ZXI6dXRlc3QxdHF1dzlrOXFsc3BoaGYzMHRhdTJxaDc1OHZmdmY3eGt2amVhM3JsYzVtajRjanNjZ3pmemdqZWFmam5sN3I4dHZ2MGFrcTN2MnplNXEwYXpmNGxuZDR2ZjdrdXNyZmVuc2RzcnI3dHNncnV2dXFrMGR2MGhlcG5yazBwemd6M2ZqMG14YzBscjI5eWY2NW5rd3Z3NzRnemVwNDc5MnJrcWE3NjlseGwwc3VhMDlzMHI`,
    );
    const parsed = await parseZcashURI(
      uri,
      remoteServer(
        'https://testnet.zec.rocks:443',
        ChainNameEnum.testChainName,
      ),
    );
    expect(parsed.kind).toBe('paymentTarget');
    if (parsed.kind === 'paymentTarget') {
      expect(parsed.target.memoString).toBe(memo);
      expect(parsed.target.address).toBe(TESTNET_UA);
      expect(parsed.target.amount).toBe(0.027);
    }
  });
});

describe('Send and the treasury', () => {
  const memo = claimMemo({ name: 'alice', ua: TESTNET_UA, term: { years: 1 } });

  test('Tests that Send pays a treasury request when the memo is the one the request gave.', () => {
    expect(
      treasuryPayment(TESTNET_UA, memo, memo, false, 'testnet'),
    ).toMatchObject({ kind: 'request', request: { action: 'claim' } });
  });

  test('Tests that Send refuses a treasury payment when the memo changed, the reply address is on, or the network differs.', () => {
    expect(
      treasuryPayment(TESTNET_UA, memo + ' ', memo, false, 'testnet'),
    ).toEqual({ kind: 'refused', why: 'memo' });
    expect(treasuryPayment(TESTNET_UA, 'hi', 'hi', false, 'testnet')).toEqual({
      kind: 'refused',
      why: 'memo',
    });
    expect(treasuryPayment(TESTNET_UA, memo, memo, true, 'testnet')).toEqual({
      kind: 'refused',
      why: 'reply-address',
    });
    expect(treasuryPayment(TESTNET_UA, memo, memo, false, 'mainnet')).toEqual({
      kind: 'refused',
      why: 'network',
    });
    expect(treasuryPayment(UA, 'hi', '', true, 'mainnet')).toEqual({
      kind: 'none',
    });
  });

  test('Tests that Send reads the treasury address in upper case as the treasury, and refuses a typed memo to it.', () => {
    expect(
      treasuryPayment(
        ZNS_TREASURY.testnet.toUpperCase(),
        'hi',
        '',
        false,
        'testnet',
      ),
    ).toEqual({ kind: 'refused', why: 'memo' });
    expect(
      treasuryPayment(
        ZNS_TREASURY.mainnet.toUpperCase(),
        'hi',
        '',
        false,
        'testnet',
      ),
    ).toEqual({ kind: 'refused', why: 'network' });
  });
});

describe('the indexer before a purchase', () => {
  const status = (key: string, treasury?: string) =>
    answered({
      jsonrpc: '2.0',
      id: 1,
      result: {
        synced_height: 1,
        viewing_key: key,
        ...(treasury ? { treasury_address: treasury } : {}),
      },
    });

  test('Tests that the registry matches when the indexer serves the pinned key and treasury of the network.', () => {
    expect(
      parseZnsStatus(
        'testnet',
        status(ZNS_VIEWING_KEY.testnet, ZNS_TREASURY.testnet),
      ),
    ).toBe('match');
  });

  test('Tests that a lying indexer stops the purchase when its key or treasury differ, or the network switched under it.', () => {
    expect(parseZnsStatus('testnet', status(ZNS_VIEWING_KEY.testnet, UA))).toBe(
      'mismatch',
    );
    expect(parseZnsStatus('testnet', status('uviewtest1fake'))).toBe(
      'mismatch',
    );
    expect(
      parseZnsStatus(
        'mainnet',
        status(ZNS_VIEWING_KEY.testnet, ZNS_TREASURY.testnet),
      ),
    ).toBe('mismatch');
    expect(parseZnsStatus('testnet', answered({}, 500))).toBe('unread');
    expect(parseZnsStatus('testnet', { ...answered({}), body: '<html>' })).toBe(
      'unread',
    );
  });

  test('Tests that availability reads free, taken or failed when the registry matches and the name lookup answers.', async () => {
    const deps = (
      lookup: Parameters<typeof checkAvailability>[1]['resolve'],
      registry: 'match' | 'mismatch' | 'mixnet' = 'match',
    ) => ({
      registry: async () => registry,
      resolve: lookup,
      isMine: async (address: string) => address === TESTNET_UA,
    });
    expect(
      await checkAvailability(
        'alice',
        deps(async () => ({ kind: 'not-found' })),
      ),
    ).toEqual({ kind: 'free' });
    expect(
      await checkAvailability(
        'alice',
        deps(async () => ({ kind: 'address', address: 'utest1other' })),
      ),
    ).toEqual({ kind: 'taken', mine: false });
    expect(
      await checkAvailability(
        'alice',
        deps(async () => ({ kind: 'address', address: TESTNET_UA })),
      ),
    ).toEqual({ kind: 'taken', mine: true });
    const resolve = jest.fn();
    expect(await checkAvailability('alice', deps(resolve, 'mismatch'))).toEqual(
      { kind: 'mismatch' },
    );
    expect(await checkAvailability('alice', deps(resolve, 'mixnet'))).toEqual({
      kind: 'failed',
      reason: 'mixnet',
    });
    expect(resolve).not.toHaveBeenCalled();
  });
});

describe('requests in the history', () => {
  const claim = claimMemo({
    name: 'alice',
    ua: TESTNET_UA,
    term: { years: 1 },
  });
  const challenge = {
    code: '417293',
    name: 'alice',
    action: 'update' as const,
    ua: TESTNET_UA,
  };

  test('Tests that a sent registration blocks a second payment while the registry has no holder for the name.', () => {
    const sent = sentRequests(
      [
        vt(ValueTransferKindEnum.Sent, ZNS_TREASURY.testnet, claim, 100),
        vt(ValueTransferKindEnum.Sent, ZNS_TREASURY.mainnet, claim, 100),
        vt(ValueTransferKindEnum.Sent, 'utest1x', claim, 100),
      ],
      'testnet',
    );
    expect(sent).toHaveLength(1);
    expect(unansweredClaim(sent, 'alice', { kind: 'not-found' })).toBeDefined();
    expect(
      unansweredClaim(sent, 'alice', { kind: 'address', address: TESTNET_UA }),
    ).toBeUndefined();
    expect(unansweredClaim(sent, 'bob', { kind: 'not-found' })).toBeUndefined();
  });

  test('Tests that a send that failed does not count as a paid registration.', () => {
    const failed = {
      ...vt(ValueTransferKindEnum.Sent, ZNS_TREASURY.testnet, claim, 100),
      status: RPCValueTransfersStatusEnum.failed,
    };
    expect(sentRequests([failed], 'testnet')).toHaveLength(0);
  });

  test('Tests that a name reads as yours only when the registry points it at the address in the request.', () => {
    expect(
      claimState({ kind: 'address', address: TESTNET_UA }, TESTNET_UA),
    ).toBe('yours');
    expect(claimState({ kind: 'address', address: UA }, TESTNET_UA)).toBe(
      'elsewhere',
    );
    expect(claimState({ kind: 'not-found' }, TESTNET_UA)).toBe('waiting');
    expect(claimState({ kind: 'failed', reason: 'network' }, TESTNET_UA)).toBe(
      'unread',
    );
  });

  test('Tests that a received challenge stays open until a reply is sent or its 30 minutes pass.', () => {
    const memo = otpMemo(challenge);
    const received = vt(ValueTransferKindEnum.Received, TESTNET_UA, memo, 1000);
    expect(openChallenges([received], [], 1000 + 60)).toEqual([
      { challenge, time: 1000 },
    ]);
    expect(openChallenges([received], [], 1000 + 1800)).toEqual([]);
    const reply = sentRequests(
      [vt(ValueTransferKindEnum.Sent, ZNS_TREASURY.testnet, memo, 1100)],
      'testnet',
    );
    expect(openChallenges([received], reply, 1000 + 60)).toEqual([]);
  });
});
