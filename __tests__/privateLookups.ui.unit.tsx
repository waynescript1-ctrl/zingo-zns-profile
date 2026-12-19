import 'react-native';
import React from 'react';

import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import ZcashMeNote from '@screens/Confirm/components/ZcashMeNote';
import RecipientField, {
  NameLookup,
} from '@screens/Send/components/RecipientField';
import type { ZcashMeCheck } from '@app/uris/zcashMeProfile';

const noop = () => {};

const withContext = (node: React.ReactElement) =>
  render(
    <ContextAppLoadedProvider
      value={{ ...defaultAppContextLoaded, translate: (key: string) => key }}
    >
      {node}
    </ContextAppLoadedProvider>,
  );

const profile = {
  username: 'zooko',
  address: 'u1pay',
  addressVerified: true,
  links: [],
};

const field = (lookup: NameLookup, onRetryName = noop) => (
  <RecipientField
    text="zooko.zcash"
    onChangeText={noop}
    onClear={noop}
    valid={0}
    publicReceiver={false}
    legacyReceiver={false}
    focused
    onFocus={noop}
    onBlur={noop}
    contact={undefined}
    pickedName=""
    matches={[]}
    lookup={lookup}
    onPickContact={noop}
    onPickName={noop}
    onRetryName={onRetryName}
    onOpenBook={noop}
    onScan={noop}
    scanRef={{ current: null }}
    onSaveContact={noop}
    own={false}
    busy={false}
  />
);

describe('ZcashMeNote', () => {
  test('Tests that the note carries the via Nym tag when the profile came over the mixnet.', () => {
    const check: ZcashMeCheck = {
      kind: 'verified',
      profile: { ...profile, via: 'nym' },
    };
    withContext(<ZcashMeNote check={check} />);
    expect(screen.getByTestId('send.confirm.zcashme-via-nym')).toBeTruthy();
  });

  test('Tests that the note has no via Nym tag when the profile came over clearnet.', () => {
    withContext(<ZcashMeNote check={{ kind: 'verified', profile }} />);
    expect(screen.queryByTestId('send.confirm.zcashme-via-nym')).toBeNull();
  });

  test('Tests that the note names the mixnet when the private lookup failed there.', () => {
    withContext(
      <ZcashMeNote check={{ kind: 'unchecked', name: 'zooko', mixnet: true }} />,
    );
    expect(screen.getByText('send.zcashme-mixnet')).toBeTruthy();
    expect(screen.queryByText('send.zcashme-unchecked')).toBeNull();
  });
});

describe('RecipientField', () => {
  test('Tests that a press on the mixnet row asks for a retry when the private lookup failed.', () => {
    const onRetryName = jest.fn();
    withContext(field({ kind: 'mixnet', name: 'zooko.zcash' }, onRetryName));
    expect(screen.getByText('send.name-mixnet')).toBeTruthy();
    fireEvent.press(screen.getByTestId('send.result.name-mixnet'));
    expect(onRetryName).toHaveBeenCalledTimes(1);
  });

  test('Tests that a name found over the mixnet shows via Nym in its row.', () => {
    withContext(
      field({
        kind: 'found',
        name: 'zooko.zcash',
        address: 'u1ttvp37uy9xq4h2kq0e6rwlm6t9k',
        via: 'nym',
      }),
    );
    expect(screen.getByText(/send\.via-nym/)).toBeTruthy();
  });
});
