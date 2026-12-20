const mockCheck = jest.fn();
jest.mock('@app/uris/nameSelfCheck', () => ({
  ...jest.requireActual('@app/uris/nameSelfCheck'),
  checkOwnName: (...args: unknown[]) => mockCheck(...args),
}));

jest.mock('@app/RPCModule', () =>
  require('../__mocks__/rpcModuleProxy').rpcModuleProxyMock(),
);

import 'react-native';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import Clipboard from '@react-native-clipboard/clipboard';

import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { ChainNameEnum, Route } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import type { HomeTabScreenProps } from '@app/types';
import Receive from '@screens/Receive';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

/** The address Receive opens on: the newest shielded one. */
const OWN = mockAddresses[2].address;
const OTHER = mockAddresses[0].address;

const props = {
  navigation: mockNavigation,
  route: { key: 'Key-1', name: Route.Receive, params: undefined },
} as HomeTabScreenProps<'Receive'>;

const receive = () => {
  const view = render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        addresses: mockAddresses,
        defaultUnifiedAddress: OWN,
        info: mockInfo,
        totalBalance: mockTotalBalance,
        server: {
          ...defaultAppContextLoaded.server,
          chainName: ChainNameEnum.mainChainName,
        },
        translate: (key: string): TranslateType => key,
      }}
    >
      <Receive {...props} />
    </ContextAppLoadedProvider>,
  );
  act(() => {
    fireEvent(view.getByTestId('receive.title'), 'layout', {
      nativeEvent: { layout: { height: 800 } },
    });
  });
  return view;
};

const checkName = async (view: ReturnType<typeof receive>) => {
  fireEvent.press(view.getByTestId('receive.checkname'));
  await act(async () => {
    fireEvent.changeText(view.getByTestId('receive.checkname-input'), 'alice');
  });
  await act(async () => {
    fireEvent.press(view.getByTestId('receive.checkname-run'));
  });
};

beforeEach(() => jest.clearAllMocks());

describe('Receive request with my name', () => {
  test('Tests that Receive hides the request when no Check my name ran.', () => {
    const view = receive();
    expect(view.getByTestId('receive.card')).toBeTruthy();
    expect(view.queryByTestId('receive.name-request-open')).toBeNull();
  });

  test('Tests that Receive offers the request with the name as its label when ZNS points the name to the shown address.', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN },
      zcashMe: { kind: 'off' },
    });
    const view = receive();
    await checkName(view);
    fireEvent.press(view.getByTestId('receive.name-request-open'));
    expect(view.getByTestId('receive.name-request-qr')).toBeTruthy();
    fireEvent.press(view.getByTestId('receive.name-request-copy'));
    expect(Clipboard.setString).toHaveBeenCalledWith(
      `zcash:${OWN}?label=alice.zcash`,
    );
  });

  test('Tests that Receive hides the request when ZNS points the name to another address of the wallet.', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OTHER },
      zcashMe: { kind: 'off' },
    });
    const view = receive();
    await checkName(view);
    expect(mockCheck).toHaveBeenCalled();
    expect(view.queryByTestId('receive.name-request-open')).toBeNull();
  });

  test('Tests that Receive hides the request when the name points to another wallet.', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'elsewhere' },
      zcashMe: { kind: 'off' },
    });
    const view = receive();
    await checkName(view);
    expect(mockCheck).toHaveBeenCalled();
    expect(view.queryByTestId('receive.name-request-open')).toBeNull();
  });

  test('Tests that Receive hides the request again when a later Check my name gets no answer from ZNS. The earlier name is not kept.', async () => {
    mockCheck.mockResolvedValueOnce({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN },
      zcashMe: { kind: 'off' },
    });
    const view = receive();
    await checkName(view);
    expect(view.getByTestId('receive.name-request-open')).toBeTruthy();
    mockCheck.mockResolvedValueOnce({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'no-answer' },
      zcashMe: { kind: 'off' },
    });
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.checkname-run'));
    });
    expect(view.queryByTestId('receive.name-request-open')).toBeNull();
  });

  test('Tests that Share my name shares a zcash: link with the shown address and the name as a .zec label when ZNS points the name to that address.', async () => {
    const RN: typeof import('react-native') = require('react-native');
    const share = jest
      .spyOn(RN.Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' });
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN },
      zcashMe: { kind: 'off' },
    });
    const view = receive();
    await checkName(view);
    fireEvent.press(view.getByTestId('receive.name-request-open'));
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.name-share'));
    });
    expect(share).toHaveBeenCalledWith({
      message: `zcash:${OWN}?label=alice.zec`,
    });
  });

  test('Tests that Receive offers no Share my name when the name points to another address of the wallet.', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OTHER },
      zcashMe: { kind: 'off' },
    });
    const view = receive();
    await checkName(view);
    expect(view.queryByTestId('receive.name-share')).toBeNull();
    expect(view.queryByTestId('receive.name-request-open')).toBeNull();
  });
});
