import type { LookupOutcome, LookupTransport } from '@app/uris/lookupTransport';
import { setLookupTransports, setPrivateLookups } from '@app/uris/lookupRoute';
import {
  clearZcashMeCache,
  lookupZcashMe,
  peekZcashMe,
  zcashMeAnsweredAt,
  zcashMeCheckFor,
} from '@app/uris/zcashMeProfile';

const PAY = 'u1pay';
const OTHER = 'u1other';

const answer = (route: 'nym' | 'clearnet', address: string): LookupOutcome => ({
  kind: 'answered',
  route,
  response: {
    status: 200,
    contentType: 'application/json',
    contentLength: 0,
    body: JSON.stringify({ address, address_verified: true }),
  },
});

/** A mixnet transport whose answer waits for `release`. */
const heldNym = () => {
  let release: (address: string) => void = () => {};
  const transport: LookupTransport = {
    route: 'nym',
    send: jest.fn(
      () =>
        new Promise<LookupOutcome>(done => {
          release = address => done(answer('nym', address));
        }),
    ),
  };
  return { transport, release: (address: string) => release(address) };
};

const clearnet: LookupTransport = {
  route: 'clearnet',
  send: jest.fn(async () => answer('clearnet', PAY)),
};

beforeEach(() => {
  jest.clearAllMocks();
  clearZcashMeCache();
  setPrivateLookups(true);
});

afterAll(() => {
  setPrivateLookups(false);
  setLookupTransports();
});

describe('A Zcash.me answer over Nym that arrives after Nym was turned off', () => {
  test('Tests that the lookup reads as a mixnet failure when private lookups went off while the answer travelled. The profile in the answer is not used.', async () => {
    const nym = heldNym();
    setLookupTransports({ nym: nym.transport, clearnet });
    const asked = lookupZcashMe('pepe');
    setPrivateLookups(false);
    nym.release(OTHER);
    const lookup = await asked;
    expect(lookup).toEqual({ kind: 'mixnet' });
    expect(zcashMeCheckFor('pepe', lookup, PAY)).toEqual({
      kind: 'unchecked',
      name: 'pepe',
      mixnet: true,
    });
  });

  test('Tests that nothing is cached on either route when the late mixnet answer is dropped. The next lookup goes direct.', async () => {
    const nym = heldNym();
    setLookupTransports({ nym: nym.transport, clearnet });
    const asked = lookupZcashMe('pepe');
    setPrivateLookups(false);
    nym.release(OTHER);
    await asked;
    expect(peekZcashMe('pepe')).toBeUndefined();
    expect(zcashMeAnsweredAt('pepe')).toBeUndefined();
    setPrivateLookups(true);
    expect(peekZcashMe('pepe')).toBeUndefined();
    setPrivateLookups(false);
    const next = await lookupZcashMe('pepe');
    expect(next).toEqual(
      expect.objectContaining({
        kind: 'profile',
        profile: expect.objectContaining({ address: PAY }),
      }),
    );
    expect(clearnet.send).toHaveBeenCalledTimes(1);
    expect(nym.transport.send).toHaveBeenCalledTimes(1);
  });

  test('Tests that the mixnet answer is used when private lookups are still on as it arrives. The profile is marked as read over Nym.', async () => {
    const nym = heldNym();
    setLookupTransports({ nym: nym.transport, clearnet });
    const asked = lookupZcashMe('pepe');
    nym.release(PAY);
    expect(await asked).toEqual({
      kind: 'profile',
      profile: expect.objectContaining({ address: PAY, via: 'nym' }),
    });
    expect(clearnet.send).not.toHaveBeenCalled();
  });
});
