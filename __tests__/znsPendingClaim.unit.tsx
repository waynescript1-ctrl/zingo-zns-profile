const mockWalletId = jest.fn(async (): Promise<string> => 'w1');
jest.mock('@app/walletBackend/utils/walletStore', () => ({
  readOpenWalletId: () => mockWalletId(),
}));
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
import AsyncStorage from '@react-native-async-storage/async-storage';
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
  memoHashOf,
  parsePendingClaim,
  pendingClaimOf,
  reconcilePendingClaim,
  sentRequests,
  unansweredClaim,
} from '@app/uris/znsRegister';
import {
  ZNS_PENDING_KEY_PREFIX,
  readPendingClaim,
  writePendingClaim,
} from '@app/services/ZnsPendingClaimImpl';

jest.setTimeout(20000);

const OWN = ZNS_TREASURY.testnet;
const MEMO = claimMemo({ name: 'alice', ua: OWN, term: { years: 1 } });
const KEY = ZNS_PENDING_KEY_PREFIX + 'w1';

const storage = AsyncStorage as unknown as Record<string, jest.Mock>;
const disk = new Map<string, string>();

const paidTx = (
  status: RPCValueTransfersStatusEnum = 'pending' as RPCValueTransfersStatusEnum,
): ValueTransferType => ({
  txid: 'b'.repeat(64),
  kind: ValueTransferKindEnum.Sent,
  confirmations: 0,
  blockheight: 0,
  time: 1,
  address: ZNS_TREASURY.testnet,
  amount: 0.04,
  memos: [MEMO],
  status,
});

const ui = ({
  vts = [] as ValueTransferType[],
  setSendPageState = jest.fn(),
  onSend = jest.fn(),
  addLastSnackbar = jest.fn(),
} = {}) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => `${key}|{name}`,
        server: remoteServer(
          'https://zec.example:443',
          ChainNameEnum.testChainName,
        ),
        zecPrice: { ...defaultAppContextLoaded.zecPrice, usd: 500 },
        valueTransfers: vts,
        setSendPageState,
        addLastSnackbar,
      }}
    >
      <BuyName address={OWN} onSend={onSend} />
    </ContextAppLoadedProvider>,
  );

const settle = async () => {
  await act(async () => {
    await new Promise(r => setTimeout(r, 0));
  });
};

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
  disk.clear();
  mockWalletId.mockResolvedValue('w1');
  mockLookup.mockResolvedValue({ kind: 'not-found' });
  storage.getItem.mockImplementation(async (k: string) => disk.get(k) ?? null);
  storage.setItem.mockImplementation(async (k: string, v: string) => {
    disk.set(k, v);
  });
  storage.removeItem.mockImplementation(async (k: string) => {
    disk.delete(k);
  });
});

describe('pending name request records', () => {
  test('Tests that a saved claim keeps the name, address, amount and memo hash, and a changed memo is refused on read.', () => {
    const record = pendingClaimOf('testnet', MEMO, 4000000, 123);
    expect(record).toEqual({
      network: 'testnet',
      name: 'alice',
      ua: OWN,
      zats: 4000000,
      memo: MEMO,
      memoHash: memoHashOf(MEMO),
      createdAt: 123,
    });
    expect(parsePendingClaim(JSON.stringify(record))).toEqual(record);
    expect(
      parsePendingClaim(JSON.stringify({ ...record, memo: MEMO + 'x' })),
    ).toBeUndefined();
    expect(parsePendingClaim('not json')).toBeUndefined();
    expect(parsePendingClaim(null)).toBeUndefined();
    expect(pendingClaimOf('testnet', 'hello', 1, 1)).toBeUndefined();
  });

  test('Tests that reconcile marks a saved request paid only when History holds a sent claim of the same name and address.', () => {
    const record = pendingClaimOf('testnet', MEMO, 4000000, 1)!;
    expect(reconcilePendingClaim(record, [])).toBe('pending-not-sent');
    expect(
      reconcilePendingClaim(record, sentRequests([paidTx()], 'testnet')),
    ).toBe('paid');
    expect(
      reconcilePendingClaim(
        record,
        sentRequests(
          [paidTx('failed' as RPCValueTransfersStatusEnum)],
          'testnet',
        ),
      ),
    ).toBe('pending-not-sent');
  });

  test('Tests that the double-pay guard refuses a second payment while a saved request for the name exists.', () => {
    const record = pendingClaimOf('testnet', MEMO, 4000000, 1)!;
    expect(unansweredClaim([], 'alice', { kind: 'not-found' }, record)).toBe(
      record,
    );
    expect(
      unansweredClaim([], 'bob', { kind: 'not-found' }, record),
    ).toBeUndefined();
    expect(unansweredClaim([], 'alice', { kind: 'not-found' })).toBeUndefined();
  });
});

describe('crash-safe name purchase', () => {
  test('Tests that the request is in storage before Send opens with it.', async () => {
    mockAvailability.mockResolvedValue({ kind: 'free' });
    const onSend = jest.fn(() => {
      // Send opens only after the record is on disk.
      expect(disk.has(KEY)).toBe(true);
    });
    const view = ui({ onSend });
    await check(view, 'alice');
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.buyname-send'));
    });
    expect(onSend).toHaveBeenCalled();
    const saved = await readPendingClaim();
    expect(saved?.name).toBe('alice');
    expect(saved?.ua).toBe(OWN);
    expect(saved?.memoHash).toBe(memoHashOf(MEMO));
  });

  test('Tests that Send does not open when the request cannot be saved.', async () => {
    mockAvailability.mockResolvedValue({ kind: 'free' });
    storage.setItem.mockRejectedValue(new Error('disk full'));
    const onSend = jest.fn();
    const addLastSnackbar = jest.fn();
    const view = ui({ onSend, addLastSnackbar });
    await check(view, 'alice');
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.buyname-send'));
    });
    expect(onSend).not.toHaveBeenCalled();
    expect(addLastSnackbar).toHaveBeenCalledWith('receive.buyname-unsaved|{name}');
  });

  test('Tests that a crash after the save and before the send shows the request as not sent, with resume and cancel.', async () => {
    await writePendingClaim(pendingClaimOf('testnet', MEMO, 4000000, 1)!);
    // A fresh mount stands for the app starting again after the crash.
    const setSendPageState = jest.fn();
    const onSend = jest.fn();
    const view = ui({ setSendPageState, onSend });
    await settle();
    expect(view.getByTestId('receive.buyname-unsent')).toBeTruthy();
    expect(view.getByText('receive.buyname-unsent|alice.zec')).toBeTruthy();
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.buyname-resume'));
    });
    const state: SendPageStateClass = setSendPageState.mock.calls[0][0];
    expect(state.toaddr.to).toBe(ZNS_TREASURY.testnet);
    expect(state.toaddr.memo).toBe(MEMO);
    expect(onSend).toHaveBeenCalled();

    const again = ui();
    await settle();
    await act(async () => {
      fireEvent.press(again.getAllByTestId('receive.buyname-cancel')[0]);
    });
    expect(disk.has(KEY)).toBe(false);
    expect(again.queryByTestId('receive.buyname-unsent')).toBeNull();
  });

  test('Tests that a crash after the send reconciles the saved request as paid and clears it.', async () => {
    await writePendingClaim(pendingClaimOf('testnet', MEMO, 4000000, 1)!);
    const view = ui({ vts: [paidTx()] });
    await settle();
    expect(disk.has(KEY)).toBe(false);
    expect(view.queryByTestId('receive.buyname-unsent')).toBeNull();
    expect(
      view.getByText('receive.buyname-sent-mempool|alice.zec'),
    ).toBeTruthy();
  });

  test('Tests that a saved request blocks a second payment for the same name.', async () => {
    await writePendingClaim(pendingClaimOf('testnet', MEMO, 4000000, 1)!);
    mockAvailability.mockResolvedValue({ kind: 'free' });
    const view = ui();
    await settle();
    await check(view, 'alice');
    expect(view.queryByTestId('receive.buyname-send')).toBeNull();
    expect(
      view.getAllByText('receive.buyname-unsent|alice.zec').length,
    ).toBeGreaterThan(0);

    await check(view, 'bob');
    expect(view.getByTestId('receive.buyname-send')).toBeTruthy();
  });
});
