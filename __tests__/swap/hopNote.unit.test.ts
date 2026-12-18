import { get } from 'lodash';

import { ValueTransferKindEnum } from '@app/AppState';
import type { ValueTransferType } from '@app/AppState';
import { SwapKitProviderEnum } from '@app/swap/enums/SwapKitProviderEnum';
import { SwapStatusEnum } from '@app/swap/enums/SwapStatusEnum';
import type { SwapRecordType } from '@app/swap/types/SwapRecordType';
import { legRole } from '@screens/Swap/swapLegs';
import en from '@app/translations/en.json';
import kk from '@app/translations/kk.json';

jest.mock('@app/RPCModule', () => ({ __esModule: true, default: {} }));

const hop = {
  txid: 'tx-1',
  kind: ValueTransferKindEnum.SendToSelf,
  amount: 0.5,
  time: 1_700_000_000,
} as ValueTransferType;

const record = {
  provider: SwapKitProviderEnum.MayachainStreaming,
  status: SwapStatusEnum.Pending,
} as SwapRecordType;

const reader = (catalog: object) => (key: string) => String(get(catalog, key));

describe('the hop note of a memo deposit', () => {
  it('Tests that the note names the provider twice in one English sentence pair when the leg is the hop to the wallet itself', () => {
    expect(legRole(hop, record, reader(en))).toEqual({
      note: 'Before paying MayaChain, your ZEC goes through this address in your wallet. MayaChain needs the payment to come from here to know it is yours.',
      warn: false,
    });
  });

  it('Tests that the Kazakh note puts the provider where Kazakh word order needs it when the app runs in Kazakh', () => {
    const { note } = legRole(hop, record, reader(kk));
    expect(note.startsWith('MayaChain провайдеріне төлемес бұрын')).toBe(true);
    expect(note).not.toContain('{provider}');
  });
});
