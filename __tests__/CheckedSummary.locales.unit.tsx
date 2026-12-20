import 'react-native';
import React from 'react';

import Clipboard from '@react-native-clipboard/clipboard';
import { fireEvent, render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { TranslateType } from '@app/AppState';
import CheckedSummary from '@screens/Confirm/components/CheckedSummary';
import type { CheckedSummary as Summary } from '@app/uris/checkedSummary';
import en from '@app/translations/en.json';
import es from '@app/translations/es.json';
import kk from '@app/translations/kk.json';
import pt from '@app/translations/pt.json';
import ru from '@app/translations/ru.json';
import tr from '@app/translations/tr.json';

const LOCALES: [string, Record<string, unknown>][] = [
  ['en', en.send],
  ['es', es.send],
  ['kk', kk.send],
  ['pt', pt.send],
  ['ru', ru.send],
  ['tr', tr.send],
];

const SOURCES: Summary['source'][] = ['typed', 'contact', 'request'];
const ROUTES: Summary['route'][] = ['nym', 'clearnet', 'not-asked'];
const ANSWERS: Summary['answer'][] = [
  { kind: 'none' },
  { kind: 'fresh' },
  { kind: 'minutes', n: 3 },
];
const PINS: Summary['pin'][] = [
  undefined,
  'first',
  'same',
  'changed',
  'reregistered',
  'unread',
  'forgotten',
];
const AGES: Summary['age'][] = [undefined, 'unknown'];
const LABELS: Summary['label'][] = [
  undefined,
  'match',
  'mismatch',
  'nobody',
  'unreachable',
  'unchecked',
  'lookalike',
];

/** Eight summaries that between them use every value of every row. */
const SUMMARIES: Summary[] = Array.from({ length: 8 }, (_, i) => ({
  name: 'pepe.zec',
  source: SOURCES[i % SOURCES.length],
  route: ROUTES[i % ROUTES.length],
  answer: ANSWERS[i % ANSWERS.length],
  pin: PINS[i % PINS.length],
  age: AGES[i % AGES.length],
  label: LABELS[i % LABELS.length],
}));

/** The report Copy check report puts on the clipboard in `send`'s language. */
const reportIn = (send: Record<string, unknown>, summary: Summary): string => {
  const translate = (key: string): TranslateType => {
    const text = send[key.replace(/^send\./, '')];
    return typeof text === 'string' ? text : key;
  };
  const view = render(
    <ContextAppLoadedProvider value={{ ...defaultAppContextLoaded, translate }}>
      <CheckedSummary summary={summary} />
    </ContextAppLoadedProvider>,
  );
  fireEvent.press(view.getByTestId('send.confirm.checked.copy'));
  view.unmount();
  return jest.mocked(Clipboard.setString).mock.calls.at(-1)?.[0] ?? '';
};

beforeEach(() => jest.clearAllMocks());

describe('Check report in every language', () => {
  test.each(SUMMARIES.map((summary, i) => [i, summary]))(
    'Tests that the report has the same number of lines in all six languages when summary %i is copied. Every line is filled in, with no key and no placeholder left.',
    (_i, summary) => {
      const reports = LOCALES.map(([locale, send]) => [
        locale,
        reportIn(send, summary).split('\n'),
      ]);
      const counts = new Set(reports.map(([, lines]) => lines.length));
      expect(counts.size).toBe(1);
      const bad = reports.flatMap(([locale, lines]) =>
        [...lines]
          .filter(
            line =>
              !line.trim() ||
              /send\.|[{}]/.test(line) ||
              /:\s*$/.test(line) ||
              /^\s*:/.test(line),
          )
          .map(line => `${locale}: ${line}`),
      );
      expect(bad).toEqual([]);
    },
  );

  test('Tests that every check report key of English has a text in the other five languages when the locale files are read', () => {
    const keys = Object.keys(en.send).filter(key =>
      /^checked-(?!only)/.test(key),
    );
    const missing = LOCALES.flatMap(([locale, send]) =>
      keys
        .filter(key => {
          const text = send[key];
          return typeof text !== 'string' || !text.trim();
        })
        .map(key => `${locale}: ${key}`),
    );
    expect(keys.length).toBeGreaterThan(30);
    expect(missing).toEqual([]);
  });
});
