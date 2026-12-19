import 'react-native';
import React from 'react';
import { render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';
import NameFacts from '@screens/Confirm/components/NameFacts';
import {
  Both,
  CheckedMinutesAgo,
  PublicAddress,
} from '@screens/Confirm/components/NameFacts.stories';
import CheckedSummary from '@screens/Confirm/components/CheckedSummary';
import {
  ContactCachedAnswer,
  RequestLabelMismatch,
  RequestLabelNotAsked,
  TypedNameOverNym,
} from '@screens/Confirm/components/CheckedSummary.stories';
import NymRecheckNote from '@screens/Confirm/components/NymRecheckNote';
import {
  Differs,
  Failed,
  Offer,
  Same,
} from '@screens/Confirm/components/NymRecheckNote.stories';
import QrLabelNote from '@screens/Send/components/QrLabelNote';
import {
  Match,
  Mismatch,
  Unchecked,
  Unreachable,
} from '@screens/Send/components/QrLabelNote.stories';
import RecipientField from '@screens/Send/components/RecipientField';
import {
  NameAgeUnknown,
  NameCheckedMinutesAgo,
  NameFresh,
  NameNobodyHolds,
  NamePublic,
  PastedAddressOfNamedContact,
} from '@screens/Send/components/RecipientField.stories';

const withContext = (node: React.ReactNode) => (
  <ContextAppLoadedProvider
    value={{
      ...defaultAppContextLoaded,
      translate: (key: string): TranslateType => key,
    }}
  >
    {node}
  </ContextAppLoadedProvider>
);

const facts = (args: typeof Both.args) => (
  <NameFacts
    alias={args?.alias ?? ''}
    publicAddress={args?.publicAddress ?? false}
    checkedMinutes={args?.checkedMinutes}
  />
);

describe('Name facts stories', () => {
  test('Tests that the public story shows the public line and no age.', () => {
    const { getByTestId, queryByTestId } = render(
      withContext(facts(PublicAddress.args)),
    );
    expect(getByTestId('send.confirm.zns-public')).toBeTruthy();
    expect(queryByTestId('send.confirm.name-age')).toBeNull();
  });

  test('Tests that the age story shows the age and no public line, and the both story shows both.', () => {
    const age = render(withContext(facts(CheckedMinutesAgo.args)));
    expect(age.getByTestId('send.confirm.name-age')).toBeTruthy();
    expect(age.queryByTestId('send.confirm.zns-public')).toBeNull();
    age.unmount();
    const both = render(withContext(facts(Both.args)));
    expect(both.getByTestId('send.confirm.name-age')).toBeTruthy();
    expect(both.getByTestId('send.confirm.zns-public')).toBeTruthy();
  });

  test('Tests that the lines stay away when the payment has no name.', () => {
    const { toJSON } = render(
      withContext(<NameFacts alias="" publicAddress checkedMinutes={3} />),
    );
    expect(toJSON()).toBeNull();
  });
});

describe('Recipient field name stories', () => {
  test.each([
    ['public', NamePublic, /send\.name-public/],
    ['fresh', NameFresh, /send\.name-fresh/],
    ['checked', NameCheckedMinutesAgo, /send\.checked-ago/],
    ['nobody', NameNobodyHolds, /send\.name-register/],
    ['age unknown', NameAgeUnknown, /send\.name-age-unknown/],
  ])(
    'Tests that the %s story shows its note in the name row.',
    (_kind, story, note) => {
      const { getByText } = render(
        withContext(
          <RecipientField
            text={story.args?.text ?? ''}
            onChangeText={jest.fn()}
            onClear={jest.fn()}
            valid={0}
            publicReceiver={false}
            legacyReceiver={false}
            focused
            onFocus={jest.fn()}
            onBlur={jest.fn()}
            contact={undefined}
            pickedName=""
            matches={[]}
            lookup={story.args?.lookup ?? { kind: 'none' }}
            onPickContact={jest.fn()}
            onPickName={jest.fn()}
            onSaveContact={jest.fn()}
            onOpenBook={jest.fn()}
            onScan={jest.fn()}
            scanRef={React.createRef()}
            busy={false}
            own={false}
          />,
        ),
      );
      expect(getByText(note)).toBeTruthy();
    },
  );
});

describe('Nym recheck note stories', () => {
  test.each([
    ['offer', Offer, 'send.confirm.zns-nym-check'],
    ['same', Same, 'send.confirm.zns-nym-same'],
    ['differs', Differs, 'send.confirm.zns-nym-differs'],
    ['failed', Failed, 'send.confirm.zns-nym-failed'],
  ])('Tests that the %s story renders its state.', (_kind, story, testID) => {
    const { getByTestId } = render(
      withContext(
        <NymRecheckNote
          check={story.args?.check ?? { kind: 'idle' }}
          alias={story.args?.alias ?? ''}
          address={story.args?.address ?? ''}
          onCheck={jest.fn()}
          withAck
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      ),
    );
    expect(getByTestId(testID)).toBeTruthy();
  });
});

test('Tests that the pasted address story names the contact and its name under the field.', () => {
  const story = PastedAddressOfNamedContact.args;
  const { getByTestId } = render(
    withContext(
      <RecipientField
        text={story?.text ?? ''}
        onChangeText={jest.fn()}
        onClear={jest.fn()}
        valid={story?.valid ?? 0}
        publicReceiver={false}
        legacyReceiver={false}
        focused={false}
        onFocus={jest.fn()}
        onBlur={jest.fn()}
        contact={story?.contact}
        pickedName=""
        matches={[]}
        lookup={{ kind: 'none' }}
        onPickContact={jest.fn()}
        onPickName={jest.fn()}
        onSaveContact={jest.fn()}
        onOpenBook={jest.fn()}
        onScan={jest.fn()}
        scanRef={React.createRef()}
        busy={false}
        own={false}
      />,
    ),
  );
  expect(getByTestId('send.address.contact-name')).toBeTruthy();
});

describe('QR label check stories', () => {
  test.each([
    ['match', Match],
    ['mismatch', Mismatch],
    ['unreachable', Unreachable],
    ['unchecked', Unchecked],
  ])('Tests that the %s story renders its row.', (kind, story) => {
    const { getByTestId } = render(
      withContext(
        <QrLabelNote
          check={story.args?.check ?? { kind: 'none' }}
          onCheck={jest.fn()}
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      ),
    );
    expect(getByTestId(`send.qr-label-${kind}`)).toBeTruthy();
  });
});

describe('What was checked stories', () => {
  test.each([
    ['typed name', TypedNameOverNym, 'pin'],
    ['contact', ContactCachedAnswer, 'pin'],
    ['label mismatch', RequestLabelMismatch, 'label'],
    ['label not asked', RequestLabelNotAsked, 'label'],
  ])(
    'Tests that the %s story renders its rows with the pin or label row.',
    (_kind, story, last) => {
      const { getByTestId, queryByTestId } = render(
        withContext(<CheckedSummary summary={story.args?.summary} />),
      );
      for (const row of ['name', 'source', 'route', 'answer', last]) {
        expect(getByTestId(`send.confirm.checked.${row}`)).toBeTruthy();
      }
      expect(
        queryByTestId(
          `send.confirm.checked.${last === 'pin' ? 'label' : 'pin'}`,
        ),
      ).toBeNull();
    },
  );
});
