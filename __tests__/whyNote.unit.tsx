/**
 * Each warning about a name carries a Why? link with what the attack looks
 * like and what to do, written in every catalog.
 */
import 'react-native';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';
import en from '@app/translations/en.json';
import es from '@app/translations/es.json';
import kk from '@app/translations/kk.json';
import pt from '@app/translations/pt.json';
import ru from '@app/translations/ru.json';
import tr from '@app/translations/tr.json';
import WhyNote, { WHY_TOPICS } from '@screens/Send/components/WhyNote';
import type { WhyTopic } from '@screens/Send/components/WhyNote';
import ZnsPinNote from '@screens/Confirm/components/ZnsPinNote';
import ZnsFreshNote from '@screens/Confirm/components/ZnsFreshNote';
import NameFacts from '@screens/Confirm/components/NameFacts';
import NymRecheckNote from '@screens/Confirm/components/NymRecheckNote';
import type { ZnsPinCheck } from '@app/uris/znsPin';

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

const pin = (check: ZnsPinCheck) => (
  <ZnsPinNote
    check={check}
    alias="alice.zcash"
    acknowledged={false}
    onAcknowledge={jest.fn()}
  />
);

describe('Why? explanations', () => {
  const catalogs: [string, { send: Record<string, unknown> }][] = [
    ['en', en],
    ['es', es],
    ['kk', kk],
    ['pt', pt],
    ['ru', ru],
    ['tr', tr],
  ];
  const cases: [string, WhyTopic, Record<string, unknown>][] = catalogs.flatMap(
    ([locale, catalog]) =>
      WHY_TOPICS.map((topic): [string, WhyTopic, Record<string, unknown>] => [
        locale,
        topic,
        catalog.send,
      ]),
  );
  test.each(cases)(
    'Tests that the %s catalog explains the %s warning with the attack and what to do.',
    (_locale, topic, send) => {
      expect(typeof send[`why-${topic}-attack`]).toBe('string');
      expect(typeof send[`why-${topic}-todo`]).toBe('string');
      expect(typeof send.why).toBe('string');
      expect(typeof send['why-close']).toBe('string');
    },
  );

  test('Tests that the link opens the explanation and closes it again.', () => {
    const view = render(withContext(<WhyNote topic="fresh" />));
    expect(view.queryByTestId('send.why.fresh.text')).toBeNull();
    fireEvent.press(view.getByTestId('send.why.fresh'));
    expect(view.getByText('send.why-fresh-attack')).toBeTruthy();
    expect(view.getByText('send.why-fresh-todo')).toBeTruthy();
    fireEvent.press(view.getByTestId('send.why.fresh'));
    expect(view.queryByTestId('send.why.fresh.text')).toBeNull();
  });

  const pinChecks: [string, ZnsPinCheck][] = [
    ['changed', { kind: 'changed', name: 'alice' }],
    ['reregistered', { kind: 'reregistered', name: 'alice', moved: false }],
    ['unchecked', { kind: 'unread', name: 'alice', moved: false }],
  ];
  test.each(pinChecks)(
    'Tests that the pin warning carries the %s explanation.',
    (topic, check) => {
      const view = render(withContext(pin(check)));
      expect(view.getByTestId(`send.why.${topic}`)).toBeTruthy();
    },
  );

  test('Tests that the fresh name, public name and Nym warnings carry their own explanations.', () => {
    const fresh = render(
      withContext(
        <ZnsFreshNote
          check={{ kind: 'fresh', name: 'alice' }}
          alias="alice.zcash"
          withAck={false}
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      ),
    );
    expect(fresh.getByTestId('send.why.fresh')).toBeTruthy();
    fresh.unmount();
    const facts = render(
      withContext(<NameFacts alias="shop.zcash" publicAddress />),
    );
    expect(facts.getByTestId('send.why.public')).toBeTruthy();
    facts.unmount();
    const nym = render(
      withContext(
        <NymRecheckNote
          check={{ kind: 'differs', address: 'u1other' }}
          alias="alice.zcash"
          address="u1paid"
          onCheck={jest.fn()}
          withAck
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      ),
    );
    expect(nym.getByTestId('send.why.nym-differs')).toBeTruthy();
  });
});
