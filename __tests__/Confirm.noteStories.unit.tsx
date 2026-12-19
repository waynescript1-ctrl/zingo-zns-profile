import 'react-native';
import React from 'react';
import { render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';
import Aq1MemoHint from '@screens/Confirm/components/Aq1MemoHint';
import ZnsPinNote from '@screens/Confirm/components/ZnsPinNote';
import {
  Malformed,
  ReplyTo,
} from '@screens/Confirm/components/Aq1MemoHint.stories';
import {
  Acknowledged,
  Changed,
  Reregistered,
  ReregisteredMoved,
} from '@screens/Confirm/components/ZnsPinNote.stories';
import PaymentLeaksNote from '@screens/Confirm/components/PaymentLeaksNote';
import {
  All,
  Clearnet,
  Transparent,
} from '@screens/Confirm/components/PaymentLeaksNote.stories';

const withContext = (node: React.ReactNode) => (
  <ContextAppLoadedProvider
    value={{
      ...defaultAppContextLoaded,
      translate: (key: string): TranslateType =>
        key === 'send.zns-pin-changed-title' ? 'moved {name}' : key,
    }}
  >
    {node}
  </ContextAppLoadedProvider>
);

describe('Confirm note stories', () => {
  test('Tests that each AQ1 hint story renders the caption of its hint', () => {
    for (const story of [Malformed, ReplyTo]) {
      const hint = story.args?.hint ?? 'none';
      const { getByText, unmount } = render(
        withContext(<Aq1MemoHint hint={hint} />),
      );
      expect(getByText(`send.aq1-${hint}`)).toBeTruthy();
      unmount();
    }
  });

  test('Tests that the pin story renders the warning with the alias in its title and the Forget action. The title template carries the alias.', () => {
    const check = Changed.args?.check ?? { kind: 'unpinned' };
    const { getByTestId, getByText } = render(
      withContext(
        <ZnsPinNote
          check={check}
          alias={Changed.args?.alias ?? ''}
          onForget={Changed.args?.onForget}
          acknowledged={Changed.args?.acknowledged ?? true}
          onAcknowledge={jest.fn()}
        />,
      ),
    );
    expect(getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
    expect(getByTestId('send.confirm.zns-pin-forget')).toBeTruthy();
    expect(getByText('send.zns-pin-changed')).toBeTruthy();
    expect(getByText('moved alice.zcash')).toBeTruthy();
  });

  test('Tests that the acknowledgement box is clear in the pin story and ticked in the acknowledged story', () => {
    for (const [story, checked] of [
      [Changed, false],
      [Acknowledged, true],
    ] as const) {
      const { getByTestId, unmount } = render(
        withContext(
          <ZnsPinNote
            check={story.args?.check ?? { kind: 'unpinned' }}
            alias={story.args?.alias ?? ''}
            acknowledged={story.args?.acknowledged ?? !checked}
            onAcknowledge={jest.fn()}
          />,
        ),
      );
      expect(getByTestId('send.confirm.zns-pin-ack')).toHaveProp(
        'accessibilityState',
        { checked, disabled: false },
      );
      unmount();
    }
  });

  test('Tests that the pin note renders nothing when the pin holds the payment address', () => {
    const { queryByTestId } = render(
      withContext(
        <ZnsPinNote
          check={{ kind: 'same' }}
          alias="alice.zcash"
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      ),
    );
    expect(queryByTestId('send.confirm.zns-pin-changed')).toBeNull();
  });

  test('Tests that each registration story renders the registration warning with its body and tick when the name was registered again', () => {
    for (const [story, body, tick] of [
      [Reregistered, 'send.zns-pin-reregistered', 'send.zns-pin-ack-owner'],
      [
        ReregisteredMoved,
        'send.zns-pin-reregistered-moved',
        'send.zns-pin-ack',
      ],
    ] as const) {
      const { getByTestId, getByText, unmount } = render(
        withContext(
          <ZnsPinNote
            check={story.args?.check ?? { kind: 'unpinned' }}
            alias={story.args?.alias ?? ''}
            acknowledged={false}
            onAcknowledge={jest.fn()}
          />,
        ),
      );
      expect(getByTestId('send.confirm.zns-pin-reregistered')).toBeTruthy();
      expect(getByText(body)).toBeTruthy();
      expect(getByText(tick)).toBeTruthy();
      unmount();
    }
  });

  test('Tests that each leak story renders one line per leak when it is shown', () => {
    for (const story of [Transparent, Clearnet, All]) {
      const leaks = story.args?.leaks ?? [];
      const { getByTestId, unmount } = render(
        withContext(<PaymentLeaksNote leaks={leaks} />),
      );
      for (const leak of leaks) {
        expect(getByTestId(`send.confirm.leak-${leak}`)).toHaveTextContent(
          `send.leak-${leak}`,
        );
      }
      unmount();
    }
  });

  test('Tests that the leak note renders nothing when the list is empty', () => {
    const { queryByTestId } = render(
      withContext(<PaymentLeaksNote leaks={[]} />),
    );
    expect(queryByTestId('send.confirm.leaks')).toBeNull();
  });
});
