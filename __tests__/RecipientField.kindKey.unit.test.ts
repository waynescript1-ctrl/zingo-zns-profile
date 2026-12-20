import 'react-native';
import { kindKey } from '@screens/Send/components/RecipientField';

describe('kindKey', () => {
  test.each([
    ['TEX1QQQQQQQQQQQQQQQQQQQQ', 'addressbook.kind-tex'],
    ['T1ABCDEFGHJKLMNPQRSTUVWX', 'addressbook.kind-transparent'],
    ['ZS1QQQQQQQQQQQQQQQQQQQQQ', 'addressbook.kind-sapling'],
    ['U1QQQQQQQQQQQQQQQQQQQQQQ', 'addressbook.kind-unified'],
    ['Tex1qqqqqqqqqqqqqqqqqqqq', 'addressbook.kind-tex'],
  ])(
    'Tests that the address kind follows the prefix when a QR code gave the address in capitals or mixed case. Input %s.',
    (address, key) => {
      expect(kindKey(address)).toBe(key);
    },
  );
});
