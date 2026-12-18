const mockReadSent = jest.fn();
jest.mock('@app/services/ZcashMeSentImpl', () => ({
  readSentZcashMe: (txid: string) => mockReadSent(txid),
}));

import 'react-native';
import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import ValueTransferDetail from '@screens/ValueTransferDetail';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const open = async (i: number) => {
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => `${key}|{name}`,
        info: mockInfo,
        valueTransfers: mockValueTransfers,
      }}
    >
      <ValueTransferDetail
        navigation={mockNavigation}
        route={{
          key: 'Key-1',
          name: Route.ValueTransferDetail,
          params: {
            index: i,
            vt: mockValueTransfers[i],
            valueTransfersSliced: mockValueTransfers,
            totalLength: mockValueTransfers.length,
          },
        }}
      />
    </ContextAppLoadedProvider>,
  );
  await act(async () => {});
};

beforeEach(() => jest.clearAllMocks());

describe('ValueTransferDetail Zcash.me line', () => {
  test('Tests that a sent payment shows what Zcash.me said at send time', async () => {
    mockReadSent.mockResolvedValue({ kind: 'verified', username: 'alice' });
    await open(0);
    expect(mockReadSent).toHaveBeenCalledWith('sent-txid-1234567890');
    expect(
      screen.getByTestId('valuetransferdetail.zcashme-verified'),
    ).toHaveTextContent('history.zcashme-verified|alice');
  });

  test('Tests that a sent payment without a record shows no Zcash.me line', async () => {
    mockReadSent.mockResolvedValue(undefined);
    await open(0);
    expect(screen.queryByText(/history\.zcashme/)).toBeNull();
  });

  test('Tests that the detail shows no Zcash.me line when the records cannot be read', async () => {
    mockReadSent.mockRejectedValue(new Error('storage'));
    await open(0);
    expect(screen.queryByText(/history\.zcashme/)).toBeNull();
  });

  test('Tests that a received payment never reads the records', async () => {
    await open(3);
    expect(mockReadSent).not.toHaveBeenCalled();
  });
});
