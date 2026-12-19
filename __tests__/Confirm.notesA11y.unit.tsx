import 'react-native';
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';
import ZcashMeNote from '@screens/Confirm/components/ZcashMeNote';
import ZnsPinNote from '@screens/Confirm/components/ZnsPinNote';
import Aq1MemoHint from '@screens/Confirm/components/Aq1MemoHint';

const words: Record<string, string> = {
  'send.zcashme-verified-title': 'Zcash.me: {who} verified this address',
  'send.zcashme-verified': 'The profile holds the address.',
  'send.zcashme-other-address-title': 'Zcash.me: {who} lists another address',
  'send.zcashme-other-address': 'Two registries.',
  'send.zcashme-other-address-addresses':
    'You pay {address}. The profile lists {other}.',
  'send.zns-pin-changed-title': '{name} pointed to another address',
  'send.zns-pin-changed': 'ZNS now gives another address.',
  'send.zns-pin-ack': 'I checked the new address with the recipient',
  'send.aq1-malformed': 'The fund will not count this memo.',
};

const ui = (children: React.ReactNode) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => words[key] ?? key,
      }}
    >
      {children}
    </ContextAppLoadedProvider>,
  );

const profile = {
  username: 'alice',
  displayName: 'Alice',
  address: 'u1pay',
  addressVerified: true,
  links: [],
};

describe('Review notes for screen readers', () => {
  test('Tests that a screen reader reads the verified Zcash.me note as one summary with its title and body', () => {
    ui(<ZcashMeNote check={{ kind: 'verified', profile }} />);
    expect(
      screen.getByRole('summary', {
        name: 'Zcash.me: Alice (@alice) verified this address. The profile holds the address.',
      }),
    ).toBeTruthy();
  });

  test('Tests that a screen reader reads the other-address Zcash.me note as an alert', () => {
    ui(
      <ZcashMeNote
        check={{ kind: 'other-address', profile }}
        address="u1sent"
      />,
    );
    expect(
      screen.getByRole('alert', {
        name: /^Zcash\.me: Alice \(@alice\) lists another address\. Two registries\. You pay u1sent/,
      }),
    ).toBeTruthy();
  });

  test('Tests that a screen reader reads the pin warning as an alert with its title and body', () => {
    ui(
      <ZnsPinNote
        check={{ kind: 'changed', name: 'pepe' }}
        alias="pepe.zec"
        acknowledged={false}
        onAcknowledge={jest.fn()}
      />,
    );
    expect(
      screen.getByLabelText(
        'pepe.zec pointed to another address. ZNS now gives another address.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  test('Tests that a screen reader reads the pin acknowledgement as a checkbox with its words and state when the pin warning shows', () => {
    const view = ui(
      <ZnsPinNote
        check={{ kind: 'changed', name: 'pepe' }}
        alias="pepe.zec"
        acknowledged={false}
        onAcknowledge={jest.fn()}
      />,
    );
    expect(
      screen.getByRole('checkbox', {
        name: 'I checked the new address with the recipient',
        checked: false,
      }),
    ).toBeTruthy();
    view.rerender(
      <ContextAppLoadedProvider
        value={{
          ...defaultAppContextLoaded,
          translate: (key: string): TranslateType => words[key] ?? key,
        }}
      >
        <ZnsPinNote
          check={{ kind: 'changed', name: 'pepe' }}
          alias="pepe.zec"
          acknowledged
          onAcknowledge={jest.fn()}
        />
      </ContextAppLoadedProvider>,
    );
    expect(
      screen.getByRole('checkbox', {
        name: 'I checked the new address with the recipient',
        checked: true,
      }),
    ).toBeTruthy();
  });

  test('Tests that a screen reader reads the malformed AQ1 hint as an alert', () => {
    ui(<Aq1MemoHint hint="malformed" />);
    expect(
      screen.getByRole('alert', { name: 'The fund will not count this memo.' }),
    ).toBeTruthy();
  });
});
