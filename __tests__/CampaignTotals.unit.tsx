import 'react-native';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';
import en from '@app/translations/en.json';
import { CampaignTotals } from '@screens/History/components/CampaignTotals';
import type { CampaignTotal } from '@screens/History/campaignTotals';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';

const english = (key: string): TranslateType =>
  key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      en,
    ) as string;

const total = (
  slug: string,
  received: [number, number],
  yours: [number, number] = [0, 0],
): CampaignTotal => ({
  slug,
  received: { count: received[0], zats: received[1] },
  yours: { count: yours[0], zats: yours[1] },
});

const block = (
  props: Partial<React.ComponentProps<typeof CampaignTotals>>,
  privacy = false,
) => {
  const onSelect = jest.fn();
  const onClear = jest.fn();
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: english,
        info: mockInfo,
        privacy,
      }}
    >
      <CampaignTotals
        totals={[]}
        onSelect={onSelect}
        onClear={onClear}
        {...props}
      />
    </ContextAppLoadedProvider>,
  );
  return { onSelect, onClear };
};

test('Tests that each campaign line shows its slug, the received donations and your donations when both exist. A side without donations shows no line.', () => {
  block({
    totals: [
      total('baspana-almaty', [3, 175_000_000], [1, 20_000_000]),
      total('auyl-mektep', [0, 0], [2, 5_000_000]),
    ],
  });
  const first = screen.getByTestId('history.campaign.baspana-almaty');
  expect(first).toHaveTextContent(
    'baspana-almatyDonations 3 · 1.75 ZECYour donations 1 · 0.2 ZEC',
  );
  expect(screen.getByTestId('history.campaign.auyl-mektep')).toHaveTextContent(
    'auyl-mektepYour donations 2 · 0.05 ZEC',
  );
  expect(screen.queryByTestId('history.campaigns.more')).toBeNull();
});

test('Tests that the block shows five lines and the count of the rest when there are seven campaigns.', () => {
  block({
    totals: ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7'].map(slug =>
      total(slug, [1, 1]),
    ),
  });
  expect(screen.getAllByTestId(/^history\.campaign\.[a-g]\d$/)).toHaveLength(5);
  expect(screen.queryByTestId('history.campaign.f6')).toBeNull();
  expect(screen.getByTestId('history.campaigns.more')).toHaveTextContent(
    '2 more',
  );
});

test('Tests that a tap on a line selects its campaign when the block lists it. A screen reader reads the line as a button.', () => {
  const { onSelect } = block({ totals: [total('baspana-almaty', [1, 1])] });
  fireEvent.press(
    screen.getByRole('button', { name: 'Show only baspana-almaty' }),
  );
  expect(onSelect).toHaveBeenCalledWith('baspana-almaty');
});

test('Tests that the amounts are masked when privacy is on. The counts and the slug show.', () => {
  block({ totals: [total('baspana-almaty', [3, 175_000_000])] }, true);
  expect(
    screen.getByTestId('history.campaign.baspana-almaty'),
  ).toHaveTextContent('baspana-almatyDonations 3 · ••••• ZEC');
});

test('Tests that a chosen campaign shows as a selected chip with Clear in place of the lines. The chip and Clear both clear it.', () => {
  const { onClear } = block({
    totals: [total('baspana-almaty', [1, 1])],
    campaign: 'baspana-almaty',
  });
  expect(screen.queryByTestId('history.campaigns')).toBeNull();
  expect(screen.getByTestId('history.campaign-chip')).toHaveTextContent(
    'baspana-almaty',
  );
  expect(
    screen.getByRole('button', {
      name: 'Campaign baspana-almaty, tap to clear',
      selected: true,
    }),
  ).toBeTruthy();
  fireEvent.press(screen.getByTestId('history.campaign-chip'));
  fireEvent.press(screen.getByRole('button', { name: 'Show every campaign' }));
  expect(onClear).toHaveBeenCalledTimes(2);
});

test('Tests that the block draws nothing when no campaign has a donation.', () => {
  block({ totals: [] });
  expect(screen.queryByTestId('history.campaigns')).toBeNull();
  expect(screen.queryByTestId('history.campaign-chip')).toBeNull();
});

test.each(['en', 'es', 'kk', 'pt', 'ru', 'tr'])(
  'Tests that the %s catalog names the campaign chip with its slug for a screen reader.',
  lang => {
    const catalog = require(`@app/translations/${lang}.json`);
    const label: string = catalog.history['campaign-chip'];
    expect(label).toContain('{slug}');
    if (lang !== 'en') {
      expect(label).not.toBe(en.history['campaign-chip']);
    }
  },
);
