import 'react-native';
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';
import ContactTwinNote from '@screens/Send/components/ContactTwinNote';
import NymRecheckNote from '@screens/Confirm/components/NymRecheckNote';
import Utils from '@app/utils';

const short = (address: string) => Utils.trimToSmall(address, 6);

const words: Record<string, string> = {
  'send.contact-twin-title': 'Not your contact',
  'send.contact-twin':
    'Looks like your contact {known} but is a different name.',
  'send.zns-nym-differs-title': 'Over Nym, {name} points elsewhere',
  'send.zns-nym-differs': 'You pay {address}. Nym gave {other}.',
  'send.zns-nym-missing-title': 'Over Nym, nobody holds {name}',
  'send.zns-nym-missing': 'You pay {address}.',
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

describe('Name warnings for screen readers', () => {
  test('Tests that a screen reader hears the title and the text of the look-alike contact row when a request label is drawn like a saved name.', () => {
    ui(<ContactTwinNote known="maria" />);
    expect(
      screen.getByRole('alert', {
        name: 'Not your contact. Looks like your contact maria but is a different name.',
      }),
    ).toBeTruthy();
  });

  test.each([
    [
      'differs',
      { kind: 'differs' as const, address: 'u1other' },
      `Over Nym, pepe.zec points elsewhere. You pay ${short('u1sent')}. Nym gave ${short('u1other')}.`,
    ],
    [
      'missing',
      { kind: 'missing' as const },
      `Over Nym, nobody holds pepe.zec. You pay ${short('u1sent')}.`,
    ],
  ])(
    'Tests that a screen reader reads the %s answer of the Nym recheck as one alert with its title and text. The tick box stays its own element.',
    (_kind, check, name) => {
      ui(
        <NymRecheckNote
          check={check}
          alias="pepe.zec"
          address="u1sent"
          onCheck={jest.fn()}
          withAck
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      );
      expect(screen.getByRole('alert', { name })).toBeTruthy();
      expect(screen.getByRole('checkbox')).toBeTruthy();
    },
  );
});
