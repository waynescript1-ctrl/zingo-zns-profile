jest.mock('@app/RPCModule', () => ({ __esModule: true, default: {} }));

import {
  AddressBookFileClass,
  ChainNameEnum,
  ToAddrClass,
} from '@app/AppState';
import { sendSubject } from '@screens/Send/sendSubject';

const maria = (chain: ChainNameEnum) =>
  new AddressBookFileClass(
    'Maria',
    'utest1mariaold',
    '#e35f36',
    false,
    chain,
    'ZEC',
    'maria.zcash',
  );

const toMaria = () => {
  const addr = new ToAddrClass(0);
  addr.to = 'u1mariamainnet';
  addr.amount = '0.5';
  addr.znsAlias = 'maria.zec';
  return addr;
};

describe('sendSubject recipient', () => {
  test('Tests that the sending screen names the typed name when the only contact saved from it is on testnet and the payment is on mainnet', () => {
    expect(
      sendSubject(
        toMaria(),
        [maria(ChainNameEnum.testChainName)],
        'u1self',
        ChainNameEnum.mainChainName,
      ).who,
    ).toBe('maria.zec');
  });

  test('Tests that the sending screen names the contact when the contact was saved from the name on the network of the payment', () => {
    expect(
      sendSubject(
        toMaria(),
        [maria(ChainNameEnum.mainChainName)],
        'u1self',
        ChainNameEnum.mainChainName,
      ).who,
    ).toBe('Maria');
  });

  test.each([
    'TEX1QQQQQQQQQQQQQQQQQQQQ',
    'TEXTEST1QQQQQQQQQQQQQQQQ',
    'Tex1qqqqqqqqqqqqqqqqqqqq',
  ])(
    'Tests that the sending screen counts two transactions when a QR code gave the TEX address in capitals or mixed case. Input %s.',
    address => {
      const to = new ToAddrClass(0);
      to.to = address;
      to.amount = '0.5';
      expect(
        sendSubject(to, [], 'u1self', ChainNameEnum.mainChainName).pair,
      ).toBe(true);
    },
  );
});
