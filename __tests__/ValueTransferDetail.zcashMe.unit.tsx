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
import type { TranslateType, ValueTransferType } from '@app/AppState';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const detail = (vt: ValueTransferType) => (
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
          index: 0,
          vt,
          valueTransfersSliced: mockValueTransfers,
          totalLength: mockValueTransfers.length,
        },
      }}
    />
  </ContextAppLoadedProvider>
);

const open = async (i: number) => {
  const view = render(detail(mockValueTransfers[i]));
  await act(async () => {});
  return view;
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

  test('Tests that the line of the previous payment goes when the detail shows another sent payment whose record is still loading', async () => {
    mockReadSent.mockResolvedValueOnce({ kind: 'verified', username: 'alice' });
    const view = await open(0);
    mockReadSent.mockReturnValueOnce(new Promise(() => {}));
    view.rerender(
      detail({ ...mockValueTransfers[0], txid: 'other-sent-txid' }),
    );
    await act(async () => {});
    expect(mockReadSent).toHaveBeenLastCalledWith('other-sent-txid');
    expect(screen.queryByText(/history\.zcashme/)).toBeNull();
  });

  test('Tests that the line of the previous payment goes when the detail shows a received payment', async () => {
    mockReadSent.mockResolvedValueOnce({ kind: 'verified', username: 'alice' });
    const view = await open(0);
    view.rerender(detail(mockValueTransfers[3]));
    await act(async () => {});
    expect(screen.queryByText(/history\.zcashme/)).toBeNull();
  });

  test('Tests that the detail shows the record of the new payment when it shows another sent payment', async () => {
    mockReadSent.mockResolvedValueOnce({ kind: 'verified', username: 'alice' });
    const view = await open(0);
    mockReadSent.mockResolvedValueOnce({ kind: 'unchecked', username: 'bob' });
    view.rerender(
      detail({ ...mockValueTransfers[0], txid: 'other-sent-txid' }),
    );
    await act(async () => {});
    expect(
      screen.getByTestId('valuetransferdetail.zcashme-unchecked'),
    ).toHaveTextContent('history.zcashme-unchecked|bob');
  });
});
