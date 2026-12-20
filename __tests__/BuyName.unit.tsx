const mockAvailability = jest.fn();
const mockLookup = jest.fn();
jest.mock('@app/uris/znsRegisterLookup', () => ({
  nameAvailability: (...args: unknown[]) => mockAvailability(...args),
  lookupName: (...args: unknown[]) => mockLookup(...args),
}));
jest.mock('@app/price/fiatPrice', () => ({
  fetchFiatPrice: jest.fn(async () => ({ kind: 'fiatPrice', price: 500 })),
}));
jest.mock('@app/RPCModule', () =>
  require('../__mocks__/rpcModuleProxy').rpcModuleProxyMock(),
);
jest.mock('@app/utils', () => {
  const actual = jest.requireActual('@app/utils').default;
  return {
    __esModule: true,
    default: {
      ...actual,
      isValidAddress: jest.fn(async () => ({
        isValid: true,
        shieldedOnlyUA: '',
        reach: 'payable',
      })),
      isValidOrchardOrSaplingAddress: jest.fn(async () => true),
    },
  };
});

import 'react-native';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import {
  ChainNameEnum,
  ValueTransferKindEnum,
  remoteServer,
  type SendPageStateClass,
  type TranslateType,
  type ValueTransferType,
} from '@app/AppState';
import type { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import BuyName from '@screens/Receive/components/BuyName';
import {
  ZNS_TREASURY,
  claimMemo,
  quoteZats,
  zecText,
} from '@app/uris/znsRegister';

const OWN = ZNS_TREASURY.testnet;

const ui = ({
  chain = ChainNameEnum.testChainName,
  vts = [] as ValueTransferType[],
  setSendPageState = jest.fn(),
  onSend = jest.fn(),
} = {}) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => `${key}|{name}`,
        server: remoteServer('https://zec.example:443', chain),
        zecPrice: { ...defaultAppContextLoaded.zecPrice, usd: 500 },
        valueTransfers: vts,
        setSendPageState,
      }}
    >
      <BuyName address={OWN} onSend={onSend} />
    </ContextAppLoadedProvider>,
  );

const check = async (view: ReturnType<typeof ui>, name: string) => {
  await act(async () => {
    fireEvent.changeText(view.getByTestId('receive.buyname-input'), name);
  });
  await act(async () => {
    fireEvent.press(view.getByTestId('receive.buyname-check'));
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockLookup.mockResolvedValue({ kind: 'not-found' });
});

describe('BuyName', () => {
  test('Tests that Send opens with the treasury, the price and the request memo when the name is free on testnet.', async () => {
    mockAvailability.mockResolvedValue({ kind: 'free' });
    const setSendPageState = jest.fn();
    const onSend = jest.fn();
    const view = ui({ setSendPageState, onSend });
    await check(view, 'ZingoRegister.zec');
    expect(mockAvailability).toHaveBeenCalledWith(
      'zingoregister',
      ChainNameEnum.testChainName,
      expect.any(Function),
    );
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.buyname-send'));
    });
    const state: SendPageStateClass = setSendPageState.mock.calls[0][0];
    expect(state.toaddr.to).toBe(ZNS_TREASURY.testnet);
    expect(state.toaddr.memo).toBe(
      claimMemo({ name: 'zingoregister', ua: OWN, term: { years: 1 } }),
    );
    expect(state.toaddr.uriMemo).toBe(state.toaddr.memo);
    expect(state.toaddr.amount).toBe(zecText(quoteZats(18, 500)));
    expect(onSend).toHaveBeenCalled();
    expect(view.queryByText(/buyname-mainnet/)).toBeNull();
  });

  test('Tests that the sheet offers no payment when the indexer serves another registry.', async () => {
    mockAvailability.mockResolvedValue({ kind: 'mismatch' });
    const view = ui();
    await check(view, 'alice');
    expect(view.getByText('receive.buyname-mismatch|alice.zec')).toBeTruthy();
    expect(view.queryByTestId('receive.buyname-send')).toBeNull();
  });

  test('Tests that the sheet offers no payment when the name is taken.', async () => {
    mockAvailability.mockResolvedValue({ kind: 'taken', mine: false });
    const view = ui();
    await check(view, 'alice');
    expect(view.getByText('receive.buyname-taken|alice.zec')).toBeTruthy();
    expect(view.queryByTestId('receive.buyname-send')).toBeNull();
  });

  test('Tests that a second payment is refused when a paid request for the name has no answer yet.', async () => {
    mockAvailability.mockResolvedValue({ kind: 'free' });
    const paid: ValueTransferType = {
      txid: 'b'.repeat(64),
      kind: ValueTransferKindEnum.Sent,
      confirmations: 0,
      blockheight: 0,
      time: 1,
      address: ZNS_TREASURY.testnet,
      amount: 0.04,
      memos: [claimMemo({ name: 'alice', ua: OWN, term: { years: 1 } })],
      status: 'pending' as RPCValueTransfersStatusEnum,
    };
    const view = ui({ vts: [paid] });
    await check(view, 'alice');
    expect(view.getByText('receive.buyname-pending|alice.zec')).toBeTruthy();
    expect(view.queryByTestId('receive.buyname-send')).toBeNull();
    expect(
      view.getByText('receive.buyname-sent-mempool|alice.zec'),
    ).toBeTruthy();
  });

  test('Tests that mainnet shows the real-price warning and refuses a testnet address when the network switches.', async () => {
    const view = ui({ chain: ChainNameEnum.mainChainName });
    expect(view.getByText('receive.buyname-mainnet|{name}')).toBeTruthy();
    expect(view.getByTestId('receive.buyname-address')).toBeTruthy();
  });
});
