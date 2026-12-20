const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import AddressBookFileClass from '@app/AppState/classes/AddressBookFileClass';
import { contactTwin } from '@app/uris/confusable';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { NYM_TIMEOUT_MS } from '@app/uris/lookupTransport';
import { memoNameMentions } from '@app/uris/memoNames';
import { checkOwnName } from '@app/uris/nameSelfCheck';
import { qrLabelNeedsTick, qrLabelVerdict } from '@app/uris/qrLabel';
import { recheckZnsContact } from '@app/uris/recheckZnsContact';
import {
  clearZnsCache,
  resolveZnsName,
  znsAnsweredAt,
} from '@app/uris/resolveZnsName';
import { clearHistoryNames, reverseZnsName } from '@app/uris/reverseZns';
import {
  clearZcashMeCache,
  lookupZcashMe,
  peekZcashMe,
} from '@app/uris/zcashMeProfile';
import {
  clearRegistry,
  loadRegistry,
  setLocalRegistry,
} from '@app/uris/znsRegistry';

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const main = ChainNameEnum.mainChainName;

const fetchMock = jest.fn();
const realFetch = global.fetch;

beforeAll(() => {
  global.fetch = fetchMock;
});

afterAll(() => {
  global.fetch = realFetch;
});

let sdkName: jest.SpyInstance;
let sdkAddress: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearZcashMeCache();
  clearHistoryNames();
  setLocalRegistry(false);
  clearRegistry();
  setLookupTransports();
  setPrivateLookups(true);
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
  sdkAddress = jest.spyOn(ZNS.prototype, 'resolveAddress');
});

afterEach(() => {
  setPrivateLookups(false);
  setLocalRegistry(false);
  jest.useRealTimers();
});

const deferred = <T>() => {
  let settle: (value: T) => void = () => {};
  const promise = new Promise<T>(resolve => {
    settle = resolve;
  });
  return { promise, settle };
};

const contact = new AddressBookFileClass(
  'Zooko',
  PAID,
  '#000',
  false,
  main,
  'ZEC',
  'zooko.zcash',
);

/** The callers that send a name lookup, each with the outcomes that mean no answer. */
const callers: [string, () => Promise<unknown>, unknown[]][] = [
  [
    'the ZNS forward lookup',
    () => resolveZnsName('zooko.zcash', main, { fresh: true }),
    [
      { ok: false, reason: 'mixnet' },
      { ok: false, reason: 'network' },
    ],
  ],
  [
    'the reverse lookup of History',
    () => reverseZnsName(PAID, main),
    [
      { kind: 'failed', reason: 'mixnet' },
      { kind: 'failed', reason: 'network' },
    ],
  ],
  [
    'the Zcash.me profile',
    () => lookupZcashMe('zooko'),
    [{ kind: 'mixnet' }, { kind: 'network' }],
  ],
  [
    'Check my name',
    () =>
      checkOwnName('zooko.zcash', { isMine: async () => true }).then(check =>
        check.kind === 'checked'
          ? { zns: check.zns.kind, zcashMe: check.zcashMe.kind }
          : check,
      ),
    [
      { zns: 'mixnet', zcashMe: 'mixnet' },
      { zns: 'no-answer', zcashMe: 'no-answer' },
    ],
  ],
  [
    'the QR label check',
    () =>
      resolveZnsName('zooko.zcash', main, { route: 'nym' }).then(found => {
        const check = qrLabelVerdict('zooko.zcash', found, PAID);
        return { kind: check.kind, tick: qrLabelNeedsTick(check) };
      }),
    [{ kind: 'unreachable', tick: true }],
  ],
  [
    'the registry download of Match names locally',
    () => {
      setLocalRegistry(true);
      return loadRegistry('mainnet', 'nym');
    },
    [
      { kind: 'failed', reason: 'mixnet' },
      { kind: 'failed', reason: 'network' },
    ],
  ],
  [
    'the ZNS forward lookup with Match names locally on',
    () => {
      setLocalRegistry(true);
      return resolveZnsName('zooko.zcash', main, { fresh: true });
    },
    [
      { ok: false, reason: 'mixnet' },
      { ok: false, reason: 'network' },
    ],
  ],
  [
    'the reverse lookup of History with Match names locally on',
    () => {
      setLocalRegistry(true);
      return reverseZnsName(PAID, main);
    },
    [
      { kind: 'failed', reason: 'mixnet' },
      { kind: 'failed', reason: 'network' },
    ],
  ],
  [
    'the contact re-check before the review',
    () => recheckZnsContact(PAID, 'zooko.zcash', [contact], main),
    [{ kind: 'unchecked', alias: 'zooko.zcash' }],
  ],
];

/** Each way the mixnet request comes back without a usable answer. */
const failures: [string, () => void][] = [
  [
    'the native request throws',
    () => mockMixnetHttp.mockRejectedValue(new Error('proxy crashed')),
  ],
  [
    'the native request fails',
    () => mockMixnetHttp.mockResolvedValue({ kind: 'failed', message: 'x' }),
  ],
  [
    'the mixnet is not ready',
    () => mockMixnetHttp.mockResolvedValue({ kind: 'unsupported' }),
  ],
  [
    'the answer is garbage',
    () =>
      mockMixnetHttp.mockResolvedValue({
        kind: 'answered',
        status: 200,
        contentType: 'text/html',
        body: '<html>captive portal</html>',
      }),
  ],
  [
    'the answer is JSON of another form',
    () =>
      mockMixnetHttp.mockResolvedValue({
        kind: 'answered',
        status: 200,
        contentType: 'application/json',
        body: '{"result":{"address":42},"address":["u1"]}',
      }),
  ],
];

describe.each(callers)('%s with private lookups on', (_name, run, failed) => {
  test.each(failures)(
    'Tests that nothing goes out in the open and the caller reports no answer when %s.',
    async (_how, arrange) => {
      arrange();
      const outcome = await run();
      expect(failed).toContainEqual(outcome);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(sdkName).not.toHaveBeenCalled();
      expect(sdkAddress).not.toHaveBeenCalled();
    },
  );

  test('Tests that nothing goes out in the open and the caller reports no answer when the mixnet request never settles. The caller gives up at its deadline.', async () => {
    jest.useFakeTimers();
    mockMixnetHttp.mockReturnValue(new Promise(() => {}));
    const outcome = run();
    await jest.advanceTimersByTimeAsync(NYM_TIMEOUT_MS + 3000);
    expect(failed).toContainEqual(await outcome);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdkName).not.toHaveBeenCalled();
    expect(sdkAddress).not.toHaveBeenCalled();
  });
});

describe('name checks that send nothing', () => {
  test('Tests that memo names and contact look-alikes reach neither the mixnet nor the open internet when they are read.', () => {
    expect(memoNameMentions('thanks from zooko.zcash').length).toBe(1);
    expect(contactTwin('zook0.zcash', ['zooko'])).toBe('zooko');
    expect(mockMixnetHttp).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdkName).not.toHaveBeenCalled();
  });
});

describe('private lookups turned on during a lookup', () => {
  test('Tests that a ZNS answer that left in the open carries no via Nym when private lookups were turned on before it came back. The next lookup asks the mixnet.', async () => {
    setPrivateLookups(false);
    const open = deferred<{ name: string; address: string }>();
    sdkName.mockReturnValue(open.promise);
    const pending = resolveZnsName('zooko.zcash', main);
    setPrivateLookups(true);
    open.settle({ name: 'zooko', address: PAID });
    const found = await pending;

    expect(found).toEqual(expect.objectContaining({ ok: true, address: PAID }));
    expect(found).not.toHaveProperty('via');
    expect(znsAnsweredAt('zooko.zcash', main)).toBeUndefined();

    mockMixnetHttp.mockResolvedValue({ kind: 'failed', message: 'x' });
    await expect(resolveZnsName('zooko.zcash', main)).resolves.toEqual({
      ok: false,
      reason: 'mixnet',
    });
    expect(mockMixnetHttp).toHaveBeenCalledTimes(1);
  });

  test('Tests that a Zcash.me profile that left in the open carries no via Nym when private lookups were turned on before it came back. The mixnet cache stays empty.', async () => {
    setPrivateLookups(false);
    const open = deferred<unknown>();
    fetchMock.mockReturnValue(open.promise);
    const pending = lookupZcashMe('zooko');
    setPrivateLookups(true);
    open.settle({
      status: 200,
      headers: {
        get: (h: string) => (h === 'content-type' ? 'application/json' : null),
      },
      text: async () => JSON.stringify({ username: 'zooko', address: PAID }),
    });
    const found = await pending;

    expect(found).toEqual(expect.objectContaining({ kind: 'profile' }));
    expect(found.kind === 'profile' && found.profile.via).toBeFalsy();
    expect(peekZcashMe('zooko')).toBeUndefined();
  });

  test('Tests that a History name whose reverse lookup left in the open carries no via Nym when its forward lookup went over the mixnet.', async () => {
    setPrivateLookups(false);
    const open = deferred<{ name: string; address: string }[]>();
    sdkAddress.mockReturnValue(open.promise);
    const pending = reverseZnsName(PAID, main);
    setPrivateLookups(true);
    mockMixnetHttp.mockResolvedValue({
      kind: 'answered',
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        result: { name: 'zooko', address: PAID },
      }),
    });
    open.settle([{ name: 'zooko', address: PAID }]);

    await expect(pending).resolves.toEqual({ kind: 'named', name: 'zooko' });
    expect(mockMixnetHttp).toHaveBeenCalled();
    expect(sdkName).not.toHaveBeenCalled();
  });
});

describe('private lookups turned off during a lookup', () => {
  const nymAnswer = (result: unknown) =>
    mockMixnetHttp.mockReturnValue(
      Promise.resolve({
        kind: 'answered',
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, result }),
      }),
    );

  test('Tests that a ZNS lookup in flight over the mixnet is not answered and nothing goes out in the open when private lookups are turned off before it comes back. The next lookup asks in the open.', async () => {
    const nym = deferred<unknown>();
    mockMixnetHttp.mockReturnValue(nym.promise);
    const pending = resolveZnsName('zooko.zcash', main);
    setPrivateLookups(false);
    nym.settle({
      kind: 'answered',
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        result: { name: 'zooko', address: PAID },
      }),
    });
    expect(await pending).toEqual({ ok: false, reason: 'mixnet' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdkName).not.toHaveBeenCalled();
    expect(znsAnsweredAt('zooko.zcash', main)).toBeUndefined();

    sdkName.mockResolvedValue({ name: 'zooko', address: PAID });
    await expect(resolveZnsName('zooko.zcash', main)).resolves.toEqual(
      expect.objectContaining({ ok: true, address: PAID }),
    );
    expect(sdkName).toHaveBeenCalledTimes(1);
    expect(mockMixnetHttp).toHaveBeenCalledTimes(1);
    nymAnswer(null);
  });

  test('Tests that a Zcash.me lookup in flight over the mixnet is not answered and nothing goes out in the open when private lookups are turned off before it comes back', async () => {
    const nym = deferred<unknown>();
    mockMixnetHttp.mockReturnValue(nym.promise);
    const pending = lookupZcashMe('zooko');
    setPrivateLookups(false);
    nym.settle({
      kind: 'answered',
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ username: 'zooko', address: PAID }),
    });
    expect(await pending).toEqual({ kind: 'mixnet' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(peekZcashMe('zooko')).toBeUndefined();
  });
});
