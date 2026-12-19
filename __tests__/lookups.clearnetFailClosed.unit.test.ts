const mockMixnetHttp = jest.fn();
jest.mock('@app/walletBackend/utils/mixnetHttp', () => ({
  mixnetHttp: (...args: unknown[]) => mockMixnetHttp(...args),
}));

import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import AddressBookFileClass from '@app/AppState/classes/AddressBookFileClass';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import { CLEARNET_TIMEOUT_MS } from '@app/uris/lookupTransport';
import { checkOwnName } from '@app/uris/nameSelfCheck';
import { qrLabelNeedsTick, qrLabelVerdict } from '@app/uris/qrLabel';
import { recheckZnsContact } from '@app/uris/recheckZnsContact';
import { clearZnsCache, resolveZnsName } from '@app/uris/resolveZnsName';
import { clearHistoryNames, reverseZnsName } from '@app/uris/reverseZns';
import { clearZcashMeCache, lookupZcashMe } from '@app/uris/zcashMeProfile';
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
  setPrivateLookups(false);
  sdkName = jest.spyOn(ZNS.prototype, 'resolveName');
  sdkAddress = jest.spyOn(ZNS.prototype, 'resolveAddress');
});

afterEach(() => {
  setLocalRegistry(false);
  jest.useRealTimers();
});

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
    [{ ok: false, reason: 'network' }],
  ],
  [
    'the reverse lookup of History',
    () => reverseZnsName(PAID, main),
    [{ kind: 'failed', reason: 'network' }],
  ],
  ['the Zcash.me profile', () => lookupZcashMe('zooko'), [{ kind: 'network' }]],
  [
    'Check my name',
    () =>
      checkOwnName('zooko.zcash', { isMine: async () => true }).then(check =>
        check.kind === 'checked'
          ? { zns: check.zns.kind, zcashMe: check.zcashMe.kind }
          : check,
      ),
    [{ zns: 'no-answer', zcashMe: 'no-answer' }],
  ],
  [
    'the QR label check',
    () =>
      resolveZnsName('zooko.zcash', main).then(found => {
        const check = qrLabelVerdict('zooko.zcash', found, PAID);
        return { kind: check.kind, tick: qrLabelNeedsTick(check) };
      }),
    [{ kind: 'unreachable', tick: true }],
  ],
  [
    'the registry download of Match names locally',
    () => {
      setLocalRegistry(true);
      return loadRegistry('mainnet', 'clearnet');
    },
    [{ kind: 'failed', reason: 'network' }],
  ],
  [
    'the contact re-check before the review',
    () => recheckZnsContact(PAID, 'zooko.zcash', [contact], main),
    [{ kind: 'unchecked', alias: 'zooko.zcash' }],
  ],
];

const answer = (contentType: string, body: string) => ({
  status: 200,
  headers: {
    get: (h: string) =>
      h.toLowerCase() === 'content-type' ? contentType : null,
  },
  text: async () => body,
  json: async () => JSON.parse(body),
});

/** Each way the open request comes back without a usable answer. */
const failures: [string, () => void][] = [
  [
    'the request throws',
    () => {
      sdkName.mockRejectedValue(new Error('offline'));
      sdkAddress.mockRejectedValue(new Error('offline'));
      fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    },
  ],
  [
    'the indexer answers with a captive portal page',
    () => {
      sdkName.mockRejectedValue(new SyntaxError('Unexpected token <'));
      sdkAddress.mockRejectedValue(new SyntaxError('Unexpected token <'));
      fetchMock.mockResolvedValue(
        answer('text/html', '<html>captive portal</html>'),
      );
    },
  ],
  [
    'the indexer answers with JSON of another form',
    () => {
      sdkName.mockResolvedValue({ name: 'zooko', address: 42 });
      sdkAddress.mockResolvedValue([{ name: 7, address: ['u1'] }]);
      fetchMock.mockResolvedValue(
        answer(
          'application/json',
          '{"result":{"address":42},"address":["u1"]}',
        ),
      );
    },
  ],
];

describe.each(callers)('%s with private lookups off', (_name, run, failed) => {
  test.each(failures)(
    'Tests that the caller reports no answer and nothing goes to the mixnet when %s.',
    async (_how, arrange) => {
      arrange();
      expect(failed).toContainEqual(await run());
      expect(mockMixnetHttp).not.toHaveBeenCalled();
    },
  );

  test('Tests that the caller reports no answer when the open request never settles. The caller gives up at its deadline.', async () => {
    jest.useFakeTimers();
    sdkName.mockReturnValue(new Promise(() => {}));
    sdkAddress.mockReturnValue(new Promise(() => {}));
    fetchMock.mockReturnValue(new Promise(() => {}));
    const outcome = run();
    await jest.advanceTimersByTimeAsync(CLEARNET_TIMEOUT_MS + 3000);
    expect(failed).toContainEqual(await outcome);
    expect(mockMixnetHttp).not.toHaveBeenCalled();
  });
});
