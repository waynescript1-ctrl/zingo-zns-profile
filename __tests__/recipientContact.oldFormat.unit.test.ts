import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import { recipientContactOf } from '@app/uris/recipientContact';
import { znsContactFor } from '@app/uris/recheckZnsContact';

/** A contact read from an address book file written before contacts kept a network. */
const oldMaria: AddressBookFileClass = JSON.parse(
  JSON.stringify({
    label: 'Maria',
    address: 'u1mariaold0000000000',
    color: '#e35f36',
    own: false,
    znsAlias: 'maria.zcash',
  }),
);

const NETWORKS = [ChainNameEnum.mainChainName, ChainNameEnum.testChainName];

describe('A contact in the old format with no network', () => {
  test.each(NETWORKS)(
    'Tests that the contact names no recipient by its ZNS name when the payment to maria.zec is on %s',
    chain => {
      expect(
        recipientContactOf(
          'u1mariaother0000000',
          'maria.zec',
          [oldMaria],
          chain,
        ),
      ).toBeUndefined();
      expect(
        znsContactFor('u1mariaother0000000', 'maria.zec', [oldMaria], chain),
      ).toBeUndefined();
    },
  );

  test.each(NETWORKS)(
    'Tests that the contact is found only by its own address when the payment on %s goes to that address',
    chain => {
      expect(
        recipientContactOf(oldMaria.address, '', [oldMaria], chain)?.label,
      ).toBe('Maria');
      expect(
        znsContactFor(oldMaria.address, '', [oldMaria], chain),
      ).toBeUndefined();
    },
  );
});

describe('A contact saved from a name in the current format', () => {
  const MAIN = ChainNameEnum.mainChainName;
  const saved = (swapChain: string) =>
    new AddressBookFileClass(
      'Maria',
      'u1mariaold0000000000',
      '#e35f36',
      false,
      MAIN,
      swapChain,
      'maria.zcash',
    );

  test('Tests that the contact names the recipient by its ZNS name only when it is a Zcash contact. A contact of another swap chain with the same name names none.', () => {
    expect(
      recipientContactOf(
        'u1mariaother0000000',
        'maria.zec',
        [saved('ZEC')],
        MAIN,
      )?.label,
    ).toBe('Maria');
    expect(
      recipientContactOf(
        'u1mariaother0000000',
        'maria.zec',
        [saved('BTC')],
        MAIN,
      ),
    ).toBeUndefined();
  });
});
