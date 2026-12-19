/**
 * Each warning row shows its own Why? text and its own tick text, and two
 * kinds share one only where the words fit both.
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
import { WHY_TOPICS } from '@screens/Send/components/WhyNote';
import { WARNING_KEYS } from '@screens/Send/components/warningKeys';
import type { WarningKind } from '@screens/Send/components/warningKeys';
import QrLabelNote from '@screens/Send/components/QrLabelNote';
import type { QrLabelCheck } from '@app/uris/qrLabel';
import NymRecheckNote from '@screens/Confirm/components/NymRecheckNote';
import ZnsPinNote from '@screens/Confirm/components/ZnsPinNote';
import ZnsFreshNote from '@screens/Confirm/components/ZnsFreshNote';
import type { ZnsPinCheck } from '@app/uris/znsPin';

const send: Record<string, unknown> = en.send;
/** The English text of a `send.` key. */
const english = (key: string): TranslateType => {
  const text = send[key.replace(/^send\./, '')];
  return typeof text === 'string' ? text : key;
};

const ui = (node: React.ReactNode) =>
  render(
    <ContextAppLoadedProvider
      value={{ ...defaultAppContextLoaded, translate: english }}
    >
      {node}
    </ContextAppLoadedProvider>,
  );

const KINDS = Object.keys(WARNING_KEYS) as WarningKind[];

describe('warning keys', () => {
  test('Tests that every warning points at a Why? topic and a tick text that every catalog holds', () => {
    for (const kind of KINDS) {
      const { why, tick } = WARNING_KEYS[kind];
      expect(WHY_TOPICS).toContain(why);
      for (const catalog of [en, es, kk, pt, ru, tr]) {
        const texts: Record<string, unknown> = catalog.send;
        expect(typeof texts[`why-${why}-attack`]).toBe('string');
        if (tick) {
          expect(typeof texts[tick.replace(/^send\./, '')]).toBe('string');
        }
      }
    }
  });

  test('Tests that kinds share a Why? text only in the groups where its words fit them all', () => {
    const byTopic = new Map<string, WarningKind[]>();
    for (const kind of KINDS) {
      const topic = WARNING_KEYS[kind].why;
      byTopic.set(topic, [...(byTopic.get(topic) ?? []), kind]);
    }
    const shared = [...byTopic.values()]
      .filter(kinds => kinds.length > 1)
      .map(kinds => [...kinds].sort());
    expect(shared).toEqual([
      ['pin-reregistered', 'pin-reregistered-moved'],
      ['pin-unread', 'pin-unread-moved', 'unchecked'],
    ]);
  });

  test('Tests that the request label and Nym warnings never use the tick about a new address', () => {
    for (const kind of KINDS.filter(
      k => k.startsWith('qr-') || k === 'nym-differs',
    )) {
      expect(WARNING_KEYS[kind].tick).toBeDefined();
      expect(WARNING_KEYS[kind].tick).not.toBe('send.zns-pin-ack');
    }
  });
});

describe('warning rows', () => {
  const qrChecks: [WarningKind, QrLabelCheck][] = [
    ['qr-mismatch', { kind: 'mismatch', alias: 'aaron.zec' }],
    ['qr-nobody', { kind: 'nobody', alias: 'aaron.zec' }],
    ['qr-unreachable', { kind: 'unreachable', alias: 'aaron.zec' }],
    ['qr-unchecked', { kind: 'unchecked', alias: 'aaron.zec' }],
    ['qr-lookalike', { kind: 'lookalike', label: '\u0430aron.zec' }],
  ];
  test.each(qrChecks)(
    'Tests that the %s row shows its own Why? text with the name and its own tick',
    (kind, check) => {
      const name = check.kind === 'lookalike' ? check.label : 'aaron.zec';
      const view = ui(
        <QrLabelNote
          check={check}
          onCheck={jest.fn()}
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      );
      const { why, tick } = WARNING_KEYS[kind];
      fireEvent.press(view.getByTestId(`send.why.${why}`));
      const text = view.getByTestId(`send.why.${why}.text`);
      expect(text).toHaveTextContent(
        String(english(`send.why-${why}-attack`))
          .split('{name}')
          .join(name),
        { exact: false },
      );
      expect(text).not.toHaveTextContent('{name}');
      expect(view.getByText(String(english(tick ?? '')))).toBeTruthy();
    },
  );

  test('Tests that the Nym row shows its own Why? text and tick', () => {
    const view = ui(
      <NymRecheckNote
        check={{ kind: 'differs', address: 'u1other' }}
        alias="aaron.zec"
        address="u1paid"
        onCheck={jest.fn()}
        withAck
        acknowledged={false}
        onAcknowledge={jest.fn()}
      />,
    );
    expect(view.getByTestId('send.why.nym-differs')).toBeTruthy();
    expect(view.getByText(String(english('send.zns-nym-ack')))).toBeTruthy();
  });

  const pinChecks: [WarningKind, ZnsPinCheck][] = [
    ['pin-changed', { kind: 'changed', name: 'aaron' }],
    ['pin-reregistered', { kind: 'reregistered', name: 'aaron', moved: false }],
    [
      'pin-reregistered-moved',
      { kind: 'reregistered', name: 'aaron', moved: true },
    ],
    ['pin-unread', { kind: 'unread', name: 'aaron', moved: false }],
    ['pin-unread-moved', { kind: 'unread', name: 'aaron', moved: true }],
  ];
  test.each(pinChecks)(
    'Tests that the %s row shows its own Why? text and tick',
    (kind, check) => {
      const view = ui(
        <ZnsPinNote
          check={check}
          alias="aaron.zec"
          acknowledged={false}
          onAcknowledge={jest.fn()}
        />,
      );
      const { why, tick } = WARNING_KEYS[kind];
      expect(view.getByTestId(`send.why.${why}`)).toBeTruthy();
      expect(view.getByText(String(english(tick ?? '')))).toBeTruthy();
    },
  );

  test('Tests that the fresh look-alike row shows its own Why? text and tick', () => {
    const view = ui(
      <ZnsFreshNote
        check={{ kind: 'fresh-lookalike', name: 'aaron', known: 'aaron' }}
        alias="aaron.zec"
        withAck
        acknowledged={false}
        onAcknowledge={jest.fn()}
      />,
    );
    expect(view.getByTestId(`send.why.${WARNING_KEYS.fresh.why}`)).toBeTruthy();
    expect(
      view.getByText(String(english(WARNING_KEYS.fresh.tick ?? ''))),
    ).toBeTruthy();
  });
});
