jest.mock('@app/services/ZcashMeSentImpl', () => ({
  readSentZcashMe: () => Promise.resolve(undefined),
}));

import 'react-native';
import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import ValueTransferDetail from '@screens/ValueTransferDetail';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, ValueTransferKindEnum } from '@app/AppState';
import type { TranslateType, ValueTransferType } from '@app/AppState';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const DONATION = 'AQ1|baspana-almaty|7KQ2M9XD|hi';
const ANCHOR = `AQ1|baspana-almaty|PROP|P3|${'a'.repeat(64)}`;
const SENT = mockValueTransfers[0];
const RECEIVED = mockValueTransfers[3];

const open = async (vt: ValueTransferType) => {
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => key,
        info: mockInfo,
        valueTransfers: [vt],
      }}
    >
      <ValueTransferDetail
        navigation={mockNavigation}
        route={{
          key: 'Key-1',
          name: Route.ValueTransferDetail,
          params: {
            index: 0,
            vt,
            valueTransfersSliced: [vt],
            totalLength: 1,
          },
        }}
      />
    </ContextAppLoadedProvider>,
  );
  await act(async () => {});
};

describe('ValueTransferDetail AQ1 badge', () => {
  test('Tests that a received donation shows its badge with the campaign and the donor code', async () => {
    await open({ ...RECEIVED, memos: [DONATION] });
    expect(
      screen.getByTestId('valuetransferdetail.aq1-donation'),
    ).toHaveTextContent('history.aq1-donationbaspana-almaty · 7KQ2M9XD');
  });

  test('Tests that a sent anchor shows its badge with the campaign and the proposal', async () => {
    await open({ ...SENT, memos: [ANCHOR] });
    expect(
      screen.getByTestId('valuetransferdetail.aq1-anchor'),
    ).toHaveTextContent('history.aq1-anchorbaspana-almaty · P3');
  });

  test('Tests that a sent donation shows the own donation tag in place of the counted one', async () => {
    await open({
      ...SENT,
      kind: ValueTransferKindEnum.Sent,
      memos: [DONATION],
    });
    expect(screen.queryByTestId('valuetransferdetail.aq1-donation')).toBeNull();
    expect(
      screen.getByTestId('valuetransferdetail.aq1-own-donation'),
    ).toHaveTextContent('history.aq1-own-donationbaspana-almaty · 7KQ2M9XD');
    expect(screen.getByTestId('valuetransferdetail.memo')).toHaveTextContent(
      DONATION,
    );
  });

  test('Tests that a received spend shows the plain memo and no tag', async () => {
    await open({ ...RECEIVED, memos: ['AQ1|baspana-almaty|OUT|rent'] });
    expect(screen.queryByTestId(/valuetransferdetail\.aq1-/)).toBeNull();
  });

  test('Tests that a screen reader reads the badge as one line with the entry, the campaign and the donor code', async () => {
    await open({ ...RECEIVED, memos: [DONATION] });
    expect(
      screen.getByLabelText('history.aq1-donation: baspana-almaty, 7KQ2M9XD'),
    ).toBeTruthy();
  });

  test('Tests that a plain memo shows no badge', async () => {
    await open(RECEIVED);
    expect(screen.queryByTestId(/valuetransferdetail\.aq1-/)).toBeNull();
  });
});

describe('ValueTransferDetail names in a memo', () => {
  test('Tests that a memo mentioning a name says the name was not checked and asks no one', async () => {
    await open({ ...RECEIVED, memos: ['Next time pay aaron.zec'] });
    expect(
      screen.getByTestId('valuetransferdetail.memo-name'),
    ).toHaveTextContent('history.memo-name');
    expect(
      screen.queryByTestId('valuetransferdetail.memo-name-lookalike'),
    ).toBeNull();
  });

  test('Tests that a name with a hidden character in a sent memo is flagged when the memo mentions it', async () => {
    await open({ ...SENT, memos: ['for aa\u200bron.zec'] });
    expect(
      screen.getByTestId('valuetransferdetail.memo-name-lookalike'),
    ).toBeTruthy();
    expect(screen.queryByTestId('valuetransferdetail.memo-name')).toBeNull();
  });

  test('Tests that a memo with no name shows no note', async () => {
    await open({ ...RECEIVED, memos: ['thanks for lunch'] });
    expect(screen.queryByTestId(/valuetransferdetail\.memo-name/)).toBeNull();
  });
});
