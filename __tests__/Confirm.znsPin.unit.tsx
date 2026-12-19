// The shared mock of the bottom sheet drops the footer. The confirm button
// is in the footer, and this mock renders it below the sheet's children.
jest.mock('@gorhom/bottom-sheet', () => {
  const actual = jest.requireActual('../__mocks__/@gorhom/bottom-sheet');
  const { Fragment, createElement } = require('react');
  return {
    ...actual,
    __esModule: true,
    default: ({
      children,
      footerComponent,
    }: {
      children: unknown;
      footerComponent: (props: object) => unknown;
    }) => createElement(Fragment, {}, children, footerComponent({})),
  };
});

const mockAuthorize = jest.fn(async () => true);
jest.mock('@app/hooks/useAuthorize', () => ({
  useAuthorize: () => mockAuthorize,
}));

const mockForget = jest.fn();
jest.mock('@app/services/ZnsPinImpl', () => ({
  forgetZnsPin: (name: string) => mockForget(name),
}));

import 'react-native';
import React from 'react';

import { act, fireEvent, render } from '@testing-library/react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Confirm from '@screens/Confirm';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, SendPageStateClass, ToAddrClass } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { AppDrawerParamList } from '@app/types';
import type { ZnsPinCheck } from '@app/uris/znsPin';
import type { ZnsCheck } from '@app/uris/recheckZnsContact';
import { SendPermitInputs } from '@app/walletBackend/transforms/sendPermit';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';
import { mockOnline } from '../__mocks__/dataMocks/mockOnline';
import { mockTotalBalance } from '../__mocks__/dataMocks/mockTotalBalance';
import { mockZecPrice } from '../__mocks__/dataMocks/mockZecPrice';

const translate = (key: string): TranslateType => key;

const page = new SendPageStateClass(new ToAddrClass(0));
page.toaddr.to = 'u1new';
page.toaddr.amount = '0.1';
page.toaddr.znsAlias = 'pepe.zcash';

function makeProps(
  znsPin?: ZnsPinCheck,
  znsCheck?: ZnsCheck,
): NativeStackScreenProps<AppDrawerParamList, 'Confirm'> {
  return {
    navigation: mockNavigation,
    route: {
      key: 'Key-1',
      name: Route.Confirm,
      params: {
        calculatedFee: 0.00001,
        proposalPools: { source: ['ironwood'], destination: ['ironwood'] },
        sendAllAmount: false,
        sendPageState: page,
        znsPin,
        znsCheck,
      },
    },
  };
}

const addLastSnackbar = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockForget.mockResolvedValue({});
});

const confirmUi = (znsPin?: ZnsPinCheck, znsCheck?: ZnsCheck) => {
  const inputs: SendPermitInputs = mockOnline;
  const state = { ...defaultAppContextLoaded };
  state.translate = translate;
  state.info = mockInfo;
  state.totalBalance = mockTotalBalance;
  state.zecPrice = mockZecPrice;
  state.biometrics = false;
  state.server = inputs.server;
  state.netInfo = inputs.netInfo;
  state.mixnetView = inputs.mixnetView;
  state.addLastSnackbar = addLastSnackbar;
  return (
    <ContextAppLoadedProvider value={state}>
      <Confirm {...makeProps(znsPin, znsCheck)} />
    </ContextAppLoadedProvider>
  );
};

describe('Confirm ZNS pin', () => {
  test('Tests that the review warns when the name pointed to another address at the last payment', () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    expect(getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
  });

  test('Tests that the send button is disabled when the pin warning shows and the user has not ticked the acknowledgement', () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    expect(getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
  });

  test('Tests that the payment leaves when the user ticks the acknowledgement and presses send. A second tick clears it and disables the button again.', async () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    fireEvent.press(getByTestId('send.confirm.zns-pin-ack'));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
    fireEvent.press(getByTestId('send.confirm.zns-pin-ack'));
    expect(getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(getByTestId('send.confirm.zns-pin-ack'));
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.button'));
    });
    expect(mockAuthorize).toHaveBeenCalledTimes(1);
    expect(mockNavigation.replace).toHaveBeenCalledWith(
      Route.Computing,
      expect.anything(),
    );
  });

  test('Tests that the send button is enabled with no acknowledgement when the review has no pin warning', () => {
    for (const pin of [undefined, { kind: 'unpinned' }, { kind: 'same' }] as (
      ZnsPinCheck | undefined
    )[]) {
      const { getByTestId, queryByTestId, unmount } = render(confirmUi(pin));
      expect(queryByTestId('send.confirm.zns-pin-ack')).toBeNull();
      expect(getByTestId('send.confirm.button')).toBeEnabled();
      unmount();
    }
  });

  test('Tests that the send button stays disabled until the tick when the user forgets the saved address of the name. Forget alone never clears the acknowledgement.', async () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.zns-pin-forget'));
    });
    expect(getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(getByTestId('send.confirm.zns-pin-ack'));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });

  test('Tests that the review shows no pin warning for a first payment or a payment to the pinned address', () => {
    for (const pin of [undefined, { kind: 'unpinned' }, { kind: 'same' }] as (
      ZnsPinCheck | undefined
    )[]) {
      const { queryByTestId, unmount } = render(confirmUi(pin));
      expect(queryByTestId('send.confirm.zns-pin-changed')).toBeNull();
      unmount();
    }
  });

  test('Tests that only the contact warning shows when the saved contact also points to another address', () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi(
        { kind: 'changed', name: 'pepe' },
        {
          kind: 'changed',
          alias: 'pepe.zcash',
          previous: 'u1pay',
          address: 'u1new',
        },
      ),
    );
    expect(getByTestId('send.confirm.zns-changed')).toBeTruthy();
    expect(queryByTestId('send.confirm.zns-pin-changed')).toBeNull();
  });

  test('Tests that the saved address is forgotten and the Forget action goes when the user taps Forget. The warning and its tick box remain on this review.', async () => {
    const { getByTestId, queryByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.zns-pin-forget'));
    });
    expect(mockForget).toHaveBeenCalledWith('pepe');
    expect(getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
    expect(queryByTestId('send.confirm.zns-pin-forget')).toBeNull();
    expect(addLastSnackbar).toHaveBeenCalledWith(
      'send.zns-pin-forgot',
      expect.anything(),
    );
  });

  test('Tests that the pin warning stays when the saved address cannot be forgotten', async () => {
    mockForget.mockRejectedValue(new Error('storage'));
    const { getByTestId } = render(
      confirmUi({ kind: 'changed', name: 'pepe' }),
    );
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.zns-pin-forget'));
    });
    expect(getByTestId('send.confirm.zns-pin-changed')).toBeTruthy();
    expect(addLastSnackbar).not.toHaveBeenCalled();
  });
});

describe('Confirm ZNS registration', () => {
  test('Tests that the review shows the registration warning and holds the payment when the name was registered again at the same address', async () => {
    const { getByTestId, getByText, queryByTestId } = render(
      confirmUi({ kind: 'reregistered', name: 'pepe', moved: false }),
    );
    expect(getByTestId('send.confirm.zns-pin-reregistered')).toBeTruthy();
    expect(queryByTestId('send.confirm.zns-pin-changed')).toBeNull();
    expect(getByText('send.zns-pin-reregistered-title')).toBeTruthy();
    expect(getByText('send.zns-pin-reregistered')).toBeTruthy();
    expect(getByText('send.zns-pin-ack-owner')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(getByTestId('send.confirm.zns-pin-ack'));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.button'));
    });
    expect(mockNavigation.replace).toHaveBeenCalledWith(
      Route.Computing,
      expect.anything(),
    );
  });

  test('Tests that the registration warning names the new address and asks for the address tick when the name was registered again at another address', () => {
    const { getByTestId, getByText } = render(
      confirmUi({ kind: 'reregistered', name: 'pepe', moved: true }),
    );
    expect(getByTestId('send.confirm.zns-pin-reregistered')).toBeTruthy();
    expect(getByText('send.zns-pin-reregistered-moved')).toBeTruthy();
    expect(getByText('send.zns-pin-ack')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
  });

  test('Tests that the registration warning and its tick show beside the contact warning when the saved contact also points to another address', () => {
    const { getByTestId } = render(
      confirmUi(
        { kind: 'reregistered', name: 'pepe', moved: true },
        {
          kind: 'changed',
          alias: 'pepe.zcash',
          previous: 'u1pay',
          address: 'u1new',
        },
      ),
    );
    expect(getByTestId('send.confirm.zns-changed')).toBeTruthy();
    expect(getByTestId('send.confirm.zns-pin-reregistered')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
  });
});

describe('Confirm contact address change', () => {
  const changed: ZnsCheck = {
    kind: 'changed',
    alias: 'pepe.zcash',
    previous: 'u1pay',
    address: 'u1new',
  };

  test('Tests that the payment waits for the address tick when the saved contact name now points to a new address. The pin agrees with the new address.', async () => {
    for (const pin of [
      undefined,
      { kind: 'same' },
      { kind: 'changed', name: 'pepe' },
    ] as (ZnsPinCheck | undefined)[]) {
      const { getByTestId, unmount } = render(confirmUi(pin, changed));
      expect(getByTestId('send.confirm.zns-changed')).toBeTruthy();
      expect(getByTestId('send.confirm.button')).toBeDisabled();
      fireEvent.press(getByTestId('send.confirm.zns-changed-ack'));
      expect(getByTestId('send.confirm.button')).toBeEnabled();
      unmount();
    }
  });

  test('Tests that the payment leaves after the address tick when the saved contact name points to a new address', async () => {
    const { getByTestId } = render(confirmUi(undefined, changed));
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.button'));
    });
    expect(mockNavigation.replace).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('send.confirm.zns-changed-ack'));
    await act(async () => {
      fireEvent.press(getByTestId('send.confirm.button'));
    });
    expect(mockNavigation.replace).toHaveBeenCalledWith(
      Route.Computing,
      expect.anything(),
    );
  });

  test('Tests that the send button waits for the tick when the pin holds a registration the lookup could not read', () => {
    const { getByTestId } = render(
      confirmUi({ kind: 'unread', name: 'pepe', moved: false }),
    );
    expect(getByTestId('send.confirm.zns-pin-unread')).toBeTruthy();
    expect(getByTestId('send.confirm.button')).toBeDisabled();
    fireEvent.press(getByTestId('send.confirm.zns-pin-ack'));
    expect(getByTestId('send.confirm.button')).toBeEnabled();
  });
});
