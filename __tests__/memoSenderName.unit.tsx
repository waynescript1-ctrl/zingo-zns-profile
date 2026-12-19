import 'react-native';
import React from 'react';

import { act, render, screen } from '@testing-library/react-native';
import { ZNS } from 'zcashname-sdk';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, ValueTransferType } from '@app/AppState';
import ValueTransferLine from '@screens/History/components/ValueTransferLine';
import MessageLine from '@screens/Messages/components/MessageLine';
import ValueTransferDetail from '@screens/ValueTransferDetail';
import { clearZnsCache } from '@app/uris/resolveZnsName';
import { clearHistoryNames } from '@app/uris/reverseZns';
import { setPrivateLookups } from '@app/uris/lookupRoute';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockServer } from '../__mocks__/dataMocks/mockServer';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

jest.mock('@app/RPCModule', () => {
  const members: Record<PropertyKey, jest.Mock> = {};
  return {
    __esModule: true,
    default: new Proxy(members, {
      get: (target, prop) => (target[prop] ??= jest.fn()),
    }),
  };
});

jest.mock('@app/services/ZcashMeSentImpl', () => ({
  readSentZcashMe: () => Promise.resolve(undefined),
}));

const PAID = 'u1qpzry9x8gf2tvdw0s3jn54khce6mua7lqqqqqqqqqqqqqqqqqqqqqqqqq';
const received: ValueTransferType = {
  ...mockValueTransfers[3],
  memos: ['from alice.zec'],
};
const sent: ValueTransferType = {
  ...mockValueTransfers[0],
  address: PAID,
  memos: ['from bob.zec'],
};

const registration = (name: string, address: string) => ({
  name,
  address,
  txid: 't',
  height: 1,
  nonce: 0,
  signature: null,
  lastAction: 'CLAIM' as const,
  listing: null,
});

const Provider = ({ children }: { children: React.ReactNode }) => (
  <ContextAppLoadedProvider
    value={{
      ...defaultAppContextLoaded,
      translate: (key: string) => key,
      info: mockInfo,
      server: mockServer,
      historyNames: true,
    }}
  >
    {children}
  </ContextAppLoadedProvider>
);

const row = (vt: ValueTransferType) =>
  render(
    <Provider>
      <ValueTransferLine
        index={0}
        hairline
        vt={vt}
        setValueTransferDetailModalShow={jest.fn()}
        registerSwipeable={jest.fn()}
        closeAllSwipeables={jest.fn()}
        closeOtherSwipeables={jest.fn()}
      />
    </Provider>,
  );

const message = (vt: ValueTransferType) =>
  render(
    <Provider>
      <MessageLine
        index={0}
        month=""
        vt={vt}
        setValueTransferDetailModalShow={jest.fn()}
      />
    </Provider>,
  );

const detail = (vt: ValueTransferType) =>
  render(
    <Provider>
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
    </Provider>,
  );

const settle = () =>
  act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });

const lookups = () => ({
  reverse: jest
    .spyOn(ZNS.prototype, 'resolveAddress')
    .mockResolvedValue([registration('alice', PAID)]),
  forward: jest
    .spyOn(ZNS.prototype, 'resolveName')
    .mockResolvedValue(registration('alice', PAID)),
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  clearZnsCache();
  clearHistoryNames();
  setPrivateLookups(false);
});

describe('A name a memo names as its sender', () => {
  test('Tests that the History row of a received payment shows no name when its memo says it is from alice.zec. No registry is asked.', async () => {
    const { reverse, forward } = lookups();
    row(received);
    await settle();
    expect(screen.queryByText(/alice\.(zec|zcash)/)).toBeNull();
    expect(reverse).not.toHaveBeenCalled();
    expect(forward).not.toHaveBeenCalled();
  });

  test('Tests that the message line shows alice.zec only inside the memo text when the memo says it is from alice.zec. No registry is asked.', async () => {
    const { reverse, forward } = lookups();
    message(received);
    await settle();
    expect(screen.getAllByText(/alice\.zec/)).toHaveLength(1);
    expect(screen.getByText('from alice.zec')).toBeTruthy();
    expect(reverse).not.toHaveBeenCalled();
    expect(forward).not.toHaveBeenCalled();
  });

  test('Tests that the payment detail shows the not-checked note and no ZNS name row when the memo says it is from alice.zec. No registry is asked.', async () => {
    const { reverse, forward } = lookups();
    detail(received);
    await settle();
    expect(screen.queryByTestId('valuetransferdetail.zns')).toBeNull();
    expect(screen.getByText('history.memo-name')).toBeTruthy();
    expect(screen.queryByText(/alice\.zcash/)).toBeNull();
    expect(reverse).not.toHaveBeenCalled();
    expect(forward).not.toHaveBeenCalled();
  });

  test('Tests that the History row of a sent payment shows the name the registry gives its address when the memo names someone else', async () => {
    const { forward } = lookups();
    row(sent);
    await settle();
    expect(screen.getByText('alice.zcash')).toBeTruthy();
    expect(screen.queryByText(/bob\.(zec|zcash)/)).toBeNull();
    expect(forward).not.toHaveBeenCalledWith('bob');
  });
});
