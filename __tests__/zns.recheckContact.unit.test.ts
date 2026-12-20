jest.mock('@app/RPCModule', () =>
  require('../__mocks__/rpcModuleProxy').rpcModuleProxyMock(),
);

import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import AddressBookFileImpl from '@app/services/AddressBookFileImpl';
import { recheckZnsContact } from '@app/uris/recheckZnsContact';
import { setPrivateLookups } from '@app/uris/lookupRoute';

const MAIN = ChainNameEnum.mainChainName;

const pepe = new AddressBookFileClass(
  'Pepe',
  'u1old',
  '#e35f36',
  false,
  MAIN,
  'ZEC',
  'pepe.zec',
);
const plain = new AddressBookFileClass(
  'Ana',
  'u1ana',
  '#e35f36',
  false,
  MAIN,
  'ZEC',
);

describe('recheckZnsContact', () => {
  test('Tests that nothing is asked when the recipient is no contact saved from a name', async () => {
    const resolve = jest.fn();
    await expect(
      recheckZnsContact('u1ana', '', [plain], MAIN, resolve),
    ).resolves.toEqual({ kind: 'none' });
    expect(resolve).not.toHaveBeenCalled();
  });

  test('Tests that a typed name with no contact is asked again when the review opens', async () => {
    const resolve = jest.fn(async (_alias: string) => ({
      ok: true as const,
      address: 'u1maria',
    }));
    await expect(
      recheckZnsContact('u1maria', 'maria.zec', [plain], MAIN, resolve),
    ).resolves.toEqual({
      kind: 'current',
      alias: 'maria.zec',
      address: 'u1maria',
    });
    expect(resolve).toHaveBeenCalledWith('maria.zec');
  });

  test('Tests that a typed name with no contact reports the new address when the owner moved it since the lookup', async () => {
    await expect(
      recheckZnsContact('u1maria', 'maria.zec', [], MAIN, async () => ({
        ok: true,
        address: 'u1moved',
      })),
    ).resolves.toEqual({
      kind: 'moved',
      alias: 'maria.zec',
      address: 'u1moved',
    });
  });

  test('Tests that the payment stops when nobody holds a typed name with no contact any more', async () => {
    await expect(
      recheckZnsContact('u1maria', 'maria.zec', [], MAIN, async () => ({
        ok: false,
        reason: 'not-found',
      })),
    ).resolves.toEqual({ kind: 'gone', alias: 'maria.zec' });
  });

  test('Tests that the payment keeps its address when the name still points to the saved one', async () => {
    await expect(
      recheckZnsContact('u1old', '', [pepe], MAIN, async () => ({
        ok: true,
        address: 'u1old',
      })),
    ).resolves.toEqual({
      kind: 'current',
      alias: 'pepe.zec',
      address: 'u1old',
    });
  });

  test('Tests that the payment moves to the new address when the owner pointed the name elsewhere', async () => {
    await expect(
      recheckZnsContact('u1old', '', [pepe], MAIN, async () => ({
        ok: true,
        address: 'u1new',
      })),
    ).resolves.toEqual({
      kind: 'changed',
      alias: 'pepe.zec',
      previous: 'u1old',
      address: 'u1new',
    });
  });

  test('Tests that the check carries the route and the registration of the answer when the name moved over Nym. The review reads them from the check.', async () => {
    const registration = { txid: 'a'.repeat(64), height: 3_000_000 };
    await expect(
      recheckZnsContact('u1old', '', [pepe], MAIN, async () => ({
        ok: true,
        address: 'u1new',
        via: 'nym',
        registration,
      })),
    ).resolves.toEqual({
      kind: 'changed',
      alias: 'pepe.zec',
      previous: 'u1old',
      address: 'u1new',
      via: 'nym',
      registration,
    });
  });

  test('Tests that the check says the registration is unread when the answer could not read it. A typed name keeps the flag on its new address.', async () => {
    await expect(
      recheckZnsContact('u1maria', 'maria.zec', [], MAIN, async () => ({
        ok: true,
        address: 'u1moved',
        registrationUnread: true,
      })),
    ).resolves.toEqual({
      kind: 'moved',
      alias: 'maria.zec',
      address: 'u1moved',
      registrationUnread: true,
    });
  });

  test('Tests that the contact is found by its name when the recipient was resolved under the other suffix', async () => {
    const resolve = jest.fn(async () => ({
      ok: true as const,
      address: 'u1old',
    }));
    await recheckZnsContact('u1other', 'PEPE.zcash', [pepe], MAIN, resolve);
    expect(resolve).toHaveBeenCalledWith('pepe.zec');
  });

  test('Tests that a contact saved from the name in capitals is found and the move is reported when the recipient was typed in lower case', async () => {
    const shouted = new AddressBookFileClass(
      'Pepe',
      'u1old',
      '#e35f36',
      false,
      MAIN,
      'ZEC',
      'PEPE.ZEC',
    );
    await expect(
      recheckZnsContact('u1typed', 'pepe.zec', [shouted], MAIN, async () => ({
        ok: true,
        address: 'u1new',
      })),
    ).resolves.toEqual({
      kind: 'changed',
      alias: 'PEPE.ZEC',
      previous: 'u1old',
      address: 'u1new',
    });
  });

  test('Tests that the typed name is checked, not the name of another contact, when the typed name resolves to an address saved from another name.', async () => {
    const resolve = jest.fn(async () => ({
      ok: true as const,
      address: 'u1old',
    }));
    await expect(
      recheckZnsContact('u1old', 'alice.zec', [pepe], MAIN, resolve),
    ).resolves.toEqual({
      kind: 'current',
      alias: 'alice.zec',
      address: 'u1old',
    });
    expect(resolve).toHaveBeenCalledWith('alice.zec');
  });

  test('Tests that the payment stops when nobody holds the name any more', async () => {
    await expect(
      recheckZnsContact('u1old', '', [pepe], MAIN, async () => ({
        ok: false,
        reason: 'not-found',
      })),
    ).resolves.toEqual({ kind: 'gone', alias: 'pepe.zec' });
  });

  test('Tests that the saved address is paid unchecked when the resolver does not answer', async () => {
    await expect(
      recheckZnsContact('u1old', '', [pepe], MAIN, async () => ({
        ok: false,
        reason: 'network',
      })),
    ).resolves.toEqual({ kind: 'unchecked', alias: 'pepe.zec' });
  });

  test('Tests that the saved address is paid unchecked when the resolver takes longer than 8 s', async () => {
    jest.useFakeTimers();
    const check = recheckZnsContact(
      'u1old',
      '',
      [pepe],
      MAIN,
      () => new Promise(() => {}),
    );
    jest.advanceTimersByTime(8000);
    await expect(check).resolves.toEqual({
      kind: 'unchecked',
      alias: 'pepe.zec',
    });
    jest.useRealTimers();
  });
});

describe('recheckZnsContact with private lookups on', () => {
  beforeEach(() => setPrivateLookups(true));
  afterEach(() => {
    setPrivateLookups(false);
    jest.useRealTimers();
  });

  test('Tests that the check waits for a mixnet answer that takes longer than the clearnet 8 s. A Nym lookup may take up to 30 s.', async () => {
    jest.useFakeTimers();
    const check = recheckZnsContact(
      'u1old',
      '',
      [pepe],
      MAIN,
      () =>
        new Promise(done =>
          setTimeout(() => done({ ok: true, address: 'u1new' }), 20000),
        ),
    );
    jest.advanceTimersByTime(20000);
    await expect(check).resolves.toEqual({
      kind: 'changed',
      alias: 'pepe.zec',
      previous: 'u1old',
      address: 'u1new',
    });
  });

  test('Tests that the saved address is paid unchecked when the mixnet does not answer past its own deadline', async () => {
    jest.useFakeTimers();
    const check = recheckZnsContact(
      'u1old',
      '',
      [pepe],
      MAIN,
      () => new Promise(() => {}),
    );
    jest.advanceTimersByTime(33000);
    await expect(check).resolves.toEqual({
      kind: 'unchecked',
      alias: 'pepe.zec',
    });
  });
});

describe('followZnsAlias', () => {
  afterEach(() => jest.restoreAllMocks());

  test('Tests that every contact saved from the name moves to the address the payment went to', async () => {
    jest
      .spyOn(AddressBookFileImpl, 'readAddressBook')
      .mockResolvedValue([pepe, plain]);
    const write = jest
      .spyOn(AddressBookFileImpl, 'writeAddressBook')
      .mockImplementation(async book => book);

    const book = await AddressBookFileImpl.followZnsAlias(
      MAIN,
      'Pepe.zcash',
      'u1new',
    );

    expect(write).toHaveBeenCalled();
    expect(book.map(contact => contact.address)).toEqual(['u1new', 'u1ana']);
  });

  test('Tests that the book is left alone when no contact follows the name', async () => {
    jest
      .spyOn(AddressBookFileImpl, 'readAddressBook')
      .mockResolvedValue([plain]);
    const write = jest.spyOn(AddressBookFileImpl, 'writeAddressBook');

    await AddressBookFileImpl.followZnsAlias(MAIN, 'pepe.zec', 'u1new');

    expect(write).not.toHaveBeenCalled();
  });
});
