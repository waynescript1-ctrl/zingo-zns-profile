const mockReadName = jest.fn();
jest.mock('@app/services/ZcashMeSentImpl', () => ({
  readSentZcashMe: () => Promise.resolve(undefined),
}));
jest.mock('@app/services/ZnsSentImpl', () => ({
  readZnsSent: (txid: string) => mockReadName(txid),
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

describe('ValueTransferDetail sent name line', () => {
  test('Tests that a payment sent to a ZNS name shows the name and that it was checked via Nym', async () => {
    mockReadName.mockResolvedValue({ name: 'aaron', route: 'nym', at: 1 });
    await open(0);
    expect(mockReadName).toHaveBeenCalledWith('sent-txid-1234567890');
    expect(
      screen.getByTestId('valuetransferdetail.zns-sent-nym'),
    ).toHaveTextContent('history.zns-sent-nym|aaron.zcash');
  });

  test('Tests that the line says how the name was checked when it went over the open internet or was not checked', async () => {
    mockReadName.mockResolvedValueOnce({
      name: 'aaron',
      route: 'clearnet',
      at: 1,
    });
    const view = await open(0);
    expect(
      screen.getByTestId('valuetransferdetail.zns-sent-clearnet'),
    ).toBeTruthy();
    mockReadName.mockResolvedValueOnce({
      name: 'bob',
      route: 'unchecked',
      at: 1,
    });
    view.rerender(
      detail({ ...mockValueTransfers[0], txid: 'other-sent-txid' }),
    );
    await act(async () => {});
    expect(
      screen.getByTestId('valuetransferdetail.zns-sent-unchecked'),
    ).toHaveTextContent('history.zns-sent-unchecked|bob.zcash');
    expect(
      screen.queryByTestId('valuetransferdetail.zns-sent-clearnet'),
    ).toBeNull();
  });

  test('Tests that no line shows without a record, when the records cannot be read, or for a received payment', async () => {
    mockReadName.mockResolvedValue(undefined);
    const view = await open(0);
    expect(screen.queryByText(/history\.zns-sent/)).toBeNull();
    view.unmount();
    mockReadName.mockRejectedValue(new Error('storage'));
    const again = await open(0);
    expect(screen.queryByText(/history\.zns-sent/)).toBeNull();
    again.unmount();
    mockReadName.mockClear();
    await open(3);
    expect(mockReadName).not.toHaveBeenCalled();
  });
});
