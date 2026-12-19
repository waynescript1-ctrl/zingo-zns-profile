import 'react-native';
import React from 'react';

import { render } from '@testing-library/react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import ZcashMeNote from '@screens/Confirm/components/ZcashMeNote';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';

const strings: Record<string, string> = {
  'send.zcashme-other-address-addresses':
    'This payment: {address}. Profile: {other}.',
};
const translate = (key: string): TranslateType => strings[key] ?? key;

const check = {
  kind: 'other-address' as const,
  profile: {
    username: 'pepe',
    address: 'u1profileaddressprofileaddress999999',
    addressVerified: true,
    links: [],
  },
};

const noteUi = () => (
  <ContextAppLoadedProvider value={{ ...defaultAppContextLoaded, translate }}>
    <ZcashMeNote
      check={check}
      address="u1paymentaddresspaymentaddress111111"
      withAck
      acknowledged={false}
      onAcknowledge={() => {}}
    />
  </ContextAppLoadedProvider>
);

const groupOf = (node: ReactTestInstance): ReactTestInstance | undefined => {
  let at: ReactTestInstance | null = node.parent;
  while (at) {
    if (typeof at.type === 'string' && at.props.accessible === true) {
      return at;
    }
    at = at.parent;
  }
  return undefined;
};

describe('ZcashMeNote for screen readers', () => {
  test('Tests that the tick box sits outside the grouped warning when Zcash.me lists another address. A grouped view reads as one element and hides its children from the screen reader.', () => {
    const { getByTestId } = render(noteUi());
    expect(groupOf(getByTestId('send.confirm.zcashme-ack'))).toBeUndefined();
  });

  test('Tests that the screen reader hears both short addresses when Zcash.me lists another address. The address line sits inside the grouped warning.', () => {
    const { getByTestId } = render(noteUi());
    const group = groupOf(getByTestId('send.confirm.zcashme-addresses'));
    expect(group?.props.accessibilityLabel).toContain('This payment: u1paym');
    expect(group?.props.accessibilityLabel).toContain('Profile: u1prof');
  });
});
