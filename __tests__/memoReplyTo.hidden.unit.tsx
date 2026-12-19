jest.mock('@app/services/ZcashMeSentImpl', () => ({
  readSentZcashMe: () => Promise.resolve(undefined),
}));

import 'react-native';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import ValueTransferDetail from '@screens/ValueTransferDetail';
import MessageLine from '@screens/Messages/components/MessageLine';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { GlobalConst, Route } from '@app/AppState';
import type { TranslateType, ValueTransferType } from '@app/AppState';
import { mockInfo } from '../__mocks__/dataMocks/mockInfo';
import { mockValueTransfers } from '../__mocks__/dataMocks/mockValueTransfers';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const RECEIVED = mockValueTransfers[3];
const HIDDEN_UA = 'u1reply\u202eabc\u200bdef';
const SHOWN_UA = 'u1reply[U+202E]abc[U+200B]def';
const PLAIN_UA = 'u1replyplainaddress';

const withReplyTo = (ua: string): ValueTransferType => ({
  ...RECEIVED,
  memos: [`hello${GlobalConst.replyTo}${ua}`],
});

const context = (vt: ValueTransferType) => ({
  ...defaultAppContextLoaded,
  translate: (key: string): TranslateType => key,
  info: mockInfo,
  valueTransfers: [vt],
});

const openDetail = async (vt: ValueTransferType) => {
  render(
    <ContextAppLoadedProvider value={context(vt)}>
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

const openMessage = async (vt: ValueTransferType) => {
  render(
    <ContextAppLoadedProvider value={context(vt)}>
      <MessageLine
        index={0}
        month=""
        vt={vt}
        setValueTransferDetailModalShow={jest.fn()}
      />
    </ContextAppLoadedProvider>,
  );
  await act(async () => {});
};

beforeEach(() => {
  jest.mocked(Clipboard.setString).mockClear();
});

describe('Reply-to address with hidden characters', () => {
  test('Tests that the payment detail shows the reply-to with its hidden characters written out when the memo hides a bidi override and a zero-width space in it. Tapping it copies nothing.', async () => {
    await openDetail(withReplyTo(HIDDEN_UA));
    expect(
      screen.getByTestId('valuetransferdetail.replyto-hidden'),
    ).toHaveTextContent('history.replyto-hidden');
    expect(screen.queryByText(HIDDEN_UA)).toBeNull();
    fireEvent.press(screen.getByText(SHOWN_UA));
    expect(Clipboard.setString).not.toHaveBeenCalled();
  });

  test('Tests that the message line shows the reply-to with its hidden characters written out when the memo hides a bidi override and a zero-width space in it. Tapping it copies nothing.', async () => {
    await openMessage(withReplyTo(HIDDEN_UA));
    expect(screen.getByTestId('messageline.replyto-hidden')).toHaveTextContent(
      'history.replyto-hidden',
    );
    expect(screen.queryByText(HIDDEN_UA)).toBeNull();
    fireEvent.press(screen.getByText(SHOWN_UA));
    expect(Clipboard.setString).not.toHaveBeenCalled();
  });

  test('Tests that the payment detail copies a plain reply-to address when it is tapped', async () => {
    await openDetail(withReplyTo(PLAIN_UA));
    expect(
      screen.queryByTestId('valuetransferdetail.replyto-hidden'),
    ).toBeNull();
    fireEvent.press(screen.getByText(PLAIN_UA));
    expect(Clipboard.setString).toHaveBeenCalledWith(PLAIN_UA);
  });

  test('Tests that the message line copies a plain reply-to address when it is tapped', async () => {
    await openMessage(withReplyTo(PLAIN_UA));
    expect(screen.queryByTestId('messageline.replyto-hidden')).toBeNull();
    fireEvent.press(screen.getByText(PLAIN_UA));
    expect(Clipboard.setString).toHaveBeenCalledWith(PLAIN_UA);
  });
});
