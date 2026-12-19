import 'react-native';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { useNavigation } from '@react-navigation/native';
import ComputingTxContent from '@screens/Computing/ComputingTxContent';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { Route, ValueTransferType } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import { ValueTransferKindEnum } from '@app/wallet/enums';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import type {
  ComputingParams,
  ComputingSubject,
} from '@app/walletBackend/transforms/sendSettlement';
import mockNavigation from '../__mocks__/dataMocks/mockNavigation';

const SINCE = 1_700_000_000;
const subject: ComputingSubject = {
  amount: '0.5000',
  who: 'Baspana',
  kind: 'send',
  pair: false,
  donor: { kind: 'donation', slug: 'baspana-almaty', code: '7KQ2M9XD' },
};
const sent = {
  txid: 'abc',
  kind: ValueTransferKindEnum.Sent,
  status: RPCValueTransfersStatusEnum.transmitted,
  confirmations: 0,
  time: SINCE + 1,
  amount: 0.5,
  blockheight: 0,
} as ValueTransferType;

const computing = (params: ComputingParams) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => key,
        valueTransfers: [sent],
      }}
    >
      <ComputingTxContent
        navigation={mockNavigation}
        route={{ key: 'Key-1', name: Route.Computing, params }}
      />
    </ContextAppLoadedProvider>,
  );

beforeEach(() => {
  (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
  (Clipboard.setString as jest.Mock).mockClear();
});

describe('Computing donor code', () => {
  test('Tests that a sent AQ1 donation shows its donor code and the audit line', () => {
    computing({ phase: 'created', txids: ['abc'], subject });
    expect(screen.getByTestId('computing.donor-code')).toHaveTextContent(
      'send.donor-code7KQ2M9XD',
    );
    expect(screen.getByText('send.donor-note-donation')).toBeTruthy();
  });

  test('Tests that the copy action puts the donor code on the clipboard', () => {
    computing({ phase: 'created', txids: ['abc'], subject });
    fireEvent.press(screen.getByLabelText('send.donor-code-copy'));
    expect(Clipboard.setString).toHaveBeenCalledWith('7KQ2M9XD');
  });

  test('Tests that a sent vote shows the vote line', () => {
    computing({
      phase: 'created',
      txids: ['abc'],
      subject: {
        ...subject,
        donor: { kind: 'vote', slug: 'baspana-almaty', code: '05VA0QHP' },
      },
    });
    expect(screen.getByText('send.donor-note-vote')).toBeTruthy();
  });

  test('Tests that the donor code waits until the send has gone. A send still being created and a failed send show none.', () => {
    computing({ subject });
    expect(screen.queryByTestId('computing.donor')).toBeNull();
    screen.unmount();
    computing({ phase: 'failed', stage: 'create', since: SINCE, subject });
    expect(screen.queryByTestId('computing.donor')).toBeNull();
  });

  test('Tests that a paid shop invoice shows the invoice code and no fund audit line', () => {
    computing({
      phase: 'created',
      txids: ['abc'],
      subject: {
        ...subject,
        donor: { kind: 'invoice', slug: 'dukeni-almaty', code: 'E7G2V9F5' },
      },
    });
    expect(screen.getByTestId('computing.donor-code')).toHaveTextContent(
      'send.invoice-codeE7G2V9F5',
    );
    expect(screen.getByLabelText('send.invoice-code-copy')).toBeTruthy();
    expect(screen.queryByText(/send\.donor-note/)).toBeNull();
    expect(screen.queryByText(/send\.donor-code/)).toBeNull();
  });

  test('Tests that a send without an AQ1 donation or vote shows no donor code', () => {
    computing({
      phase: 'created',
      txids: ['abc'],
      subject: { ...subject, donor: undefined },
    });
    expect(screen.queryByTestId('computing.donor')).toBeNull();
  });
});
