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
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import type { TranslateType } from '@app/AppState';
import CheckName from '@screens/Receive/components/CheckName';
import AddressCard from '@screens/Receive/components/AddressCard';
import { mockAddresses } from '../__mocks__/dataMocks/mockAddresses';
import QRCode from 'react-native-qrcode-svg';

const OWN_UA = mockAddresses[0].address;

const ui = (zcashMeCheck = true, latestBlock = 3_000_000) =>
  render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string): TranslateType => `${key}|{name}`,
        zcashMeCheck,
        info: { ...defaultAppContextLoaded.info, latestBlock },
      }}
    >
      <CheckName />
    </ContextAppLoadedProvider>,
  );

const typeAndRun = async (view: ReturnType<typeof ui>, name: string) => {
  await act(async () => {
    fireEvent.changeText(view.getByTestId('receive.checkname-input'), name);
  });
  await act(async () => {
    fireEvent.press(view.getByTestId('receive.checkname-run'));
  });
};

beforeEach(() => jest.clearAllMocks());

describe('CheckName', () => {
  test('Tests that the sheet asks without Zcash.me and shows the ZNS line alone when the user turned the Zcash.me check off', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN_UA },
      zcashMe: { kind: 'off' },
    });
    const view = ui(false);
    await typeAndRun(view, 'alice');
    expect(mockCheck).toHaveBeenCalledWith('alice', {
      isMine: expect.any(Function),
      zcashMe: false,
    });
    expect(view.getAllByTestId('receive.checkname-here')).toHaveLength(1);
    expect(view.queryByText(/checkname-zcashme/)).toBeNull();
  });

  test('Tests that the sheet shows one line per registry when both point to this wallet. The Zcash.me line names the verified profile.', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN_UA },
      zcashMe: { kind: 'here', verified: true },
    });
    const view = ui();
    await typeAndRun(view, 'alice');
    expect(mockCheck).toHaveBeenCalledWith('alice', {
      isMine: expect.any(Function),
      zcashMe: true,
    });
    expect(view.getAllByTestId('receive.checkname-here')).toHaveLength(2);
    expect(
      view.getByText('receive.checkname-zns-here|alice.zcash'),
    ).toBeTruthy();
    expect(
      view.getByText('receive.checkname-zcashme-here-verified|alice'),
    ).toBeTruthy();
  });

  test('Tests that a registry pointing to another wallet reads as elsewhere and a missing one reads muted', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'elsewhere' },
      zcashMe: { kind: 'not-found' },
    });
    const view = ui();
    await typeAndRun(view, 'alice.zcash');
    expect(view.getByTestId('receive.checkname-elsewhere')).toBeTruthy();
    expect(view.getByTestId('receive.checkname-muted')).toBeTruthy();
    expect(
      view.getByText('receive.checkname-zcashme-not-found|alice'),
    ).toBeTruthy();
  });

  test('Tests that each registry the mixnet could not reach shows the mixnet message of the Send review, not a plain no-answer', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'mixnet' },
      zcashMe: { kind: 'mixnet' },
    });
    const view = ui();
    await typeAndRun(view, 'alice');
    expect(view.getAllByTestId('receive.checkname-muted')).toHaveLength(2);
    expect(view.getByText('send.zcashme-mixnet|alice.zcash')).toBeTruthy();
    expect(view.getByText('send.zcashme-mixnet|alice')).toBeTruthy();
    expect(view.queryByText(/no-answer/)).toBeNull();
  });

  test('Tests that an unsafe name shows the field error and no registry line', async () => {
    mockCheck.mockResolvedValue({
      kind: 'error',
      errorKey: 'receive.checkname-invalid',
    });
    const view = ui();
    await typeAndRun(view, 'a/b');
    expect(view.getByTestId('receive.checkname-input.error')).toBeTruthy();
    expect(view.queryByTestId('receive.checkname-here')).toBeNull();
  });

  test('Tests that the lines go when the name changes', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN_UA },
      zcashMe: { kind: 'elsewhere' },
    });
    const view = ui();
    await typeAndRun(view, 'alice');
    await act(async () => {
      fireEvent.changeText(view.getByTestId('receive.checkname-input'), 'bob');
    });
    expect(view.queryByTestId('receive.checkname-here')).toBeNull();
    expect(view.queryByTestId('receive.checkname-elsewhere')).toBeNull();
  });

  test('Tests that the answer for an earlier name never shows when the name changes during the check. The button leaves the busy state.', async () => {
    let finish: (check: unknown) => void = () => {};
    mockCheck.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    const view = ui();
    await typeAndRun(view, 'alice');
    await act(async () => {
      fireEvent.changeText(view.getByTestId('receive.checkname-input'), 'bob');
    });
    await act(async () => {
      finish({
        kind: 'checked',
        username: 'alice',
        zns: { kind: 'here', address: OWN_UA },
        zcashMe: { kind: 'here', verified: true },
      });
    });
    expect(view.queryByTestId('receive.checkname-here')).toBeNull();
    expect(view.getByTestId('receive.checkname-run')).toBeEnabled();
  });

  test('Tests that the check button stays disabled while the field is empty', () => {
    const view = ui();
    expect(view.getByTestId('receive.checkname-run')).toBeDisabled();
  });

  test('Tests that a check that ends after the sheet closed logs no error', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    let finish: (check: unknown) => void = () => {};
    mockCheck.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    const view = ui();
    await typeAndRun(view, 'alice');
    view.unmount();
    await act(async () => {
      finish({
        kind: 'checked',
        username: 'alice',
        zns: { kind: 'here', address: OWN_UA },
        zcashMe: { kind: 'here', verified: true },
      });
    });
    expect(mockCheck).toHaveBeenCalledTimes(1);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe('AddressCard check-name entry', () => {
  const card = (onCheckName?: () => void) =>
    render(
      <ContextAppLoadedProvider
        value={{
          ...defaultAppContextLoaded,
          translate: (key: string): TranslateType => key,
        }}
      >
        <AddressCard
          address={mockAddresses[0]}
          tag=""
          pinned={false}
          onTogglePin={jest.fn()}
          onCopy={jest.fn()}
          onVerify={jest.fn()}
          onAddTag={jest.fn()}
          onCheckName={onCheckName}
        />
      </ContextAppLoadedProvider>,
    );

  test('Tests that the card offers Check my name and opens it when Receive passes the handler', () => {
    const open = jest.fn();
    const view = card(open);
    fireEvent.press(view.getByTestId('receive.checkname'));
    expect(open).toHaveBeenCalled();
  });

  test('Tests that the card hides Check my name when Receive passes no handler. Receive passes none off mainnet.', () => {
    expect(card().queryByTestId('receive.checkname')).toBeNull();
  });
});

describe('CheckName shareable result', () => {
  test('Tests that the sheet shows a result card and shares its text with the name and the height and no address when ZNS points to this wallet', async () => {
    const RN: typeof import('react-native') = require('react-native');
    const share = jest
      .spyOn(RN.Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' });
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN_UA },
      zcashMe: { kind: 'here', verified: true },
    });
    const view = ui();
    await typeAndRun(view, 'alice');
    expect(view.getByTestId('receive.checkname-proof')).toBeTruthy();
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.checkname-proof-share'));
    });
    const message: string = share.mock.calls[0][0].message ?? '';
    expect(message).toContain('alice.zcash');
    expect(message).toContain('receive.checkname-proof-height');
    expect(message).toContain('receive.checkname-proof-zcashme-verified');
    expect(message).not.toMatch(/u1|utest1|zs1|t1[a-z0-9]{10}/i);
  });

  test('Tests that the sheet shows no result card when ZNS points elsewhere', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'elsewhere' },
      zcashMe: { kind: 'off' },
    });
    const view = ui();
    await typeAndRun(view, 'alice');
    expect(view.queryByTestId('receive.checkname-proof')).toBeNull();
  });
});

describe('CheckName height of the shareable result', () => {
  test('Tests that the card keeps the block height of the check when the chain tip moves on afterwards', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN_UA },
      zcashMe: { kind: 'off' },
    });
    const at = (latestBlock: number) => (
      <ContextAppLoadedProvider
        value={{
          ...defaultAppContextLoaded,
          translate: (key: string): TranslateType => `${key}|{height}`,
          zcashMeCheck: false,
          info: { ...defaultAppContextLoaded.info, latestBlock },
        }}
      >
        <CheckName />
      </ContextAppLoadedProvider>
    );
    const view = render(at(3_000_000));
    await typeAndRun(view, 'alice');
    view.rerender(at(3_000_024));
    expect(view.getByTestId('receive.checkname-proof')).toHaveTextContent(
      /3000000/,
    );
    expect(view.getByTestId('receive.checkname-proof')).not.toHaveTextContent(
      /3000024/,
    );
  });
});

describe('CheckName QR of the result', () => {
  test('Tests that the card QR holds the same text as Share and no address or balance', async () => {
    const RN: typeof import('react-native') = require('react-native');
    const share = jest
      .spyOn(RN.Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' });
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'here', address: OWN_UA },
      zcashMe: { kind: 'here', verified: false },
    });
    const view = ui();
    await typeAndRun(view, 'alice');
    expect(view.getByTestId('receive.checkname-proof-qr')).toBeTruthy();
    const calls = jest.mocked(QRCode).mock.calls;
    const payload: string = calls[calls.length - 1][0].value ?? '';
    await act(async () => {
      fireEvent.press(view.getByTestId('receive.checkname-proof-share'));
    });
    expect(payload).toBe(share.mock.calls[0][0].message);
    expect(payload).toContain('alice.zcash');
    expect(payload).toContain('receive.checkname-proof-height');
    for (const { address } of mockAddresses) {
      expect(payload).not.toContain(address);
    }
    expect(payload).not.toMatch(/u1|utest1|zs1|t1[a-z0-9]{10}|balance/i);
  });

  test('Tests that no QR shows when ZNS points elsewhere', async () => {
    mockCheck.mockResolvedValue({
      kind: 'checked',
      username: 'alice',
      zns: { kind: 'elsewhere' },
      zcashMe: { kind: 'off' },
    });
    const view = ui();
    await typeAndRun(view, 'alice');
    expect(view.queryByTestId('receive.checkname-proof-qr')).toBeNull();
  });
});
