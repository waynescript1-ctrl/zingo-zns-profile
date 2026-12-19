/**
 * @format
 */

import 'react-native';
import React from 'react';
import { act, render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';

import ContactSheet, { ContactEdit } from '@ui/widgets/ContactSheet';
import { ChainNameEnum } from '@app/AppState';
import Utils from '@app/utils';
import * as zns from '@app/uris/resolveZnsName';
import { mockTranslate } from '../__mocks__/dataMocks/mockTranslate';

jest.mock('@app/RPCModule', () => ({ __esModule: true, default: {} }));

const sheet = (edit: ContactEdit) =>
  render(
    <ContextAppLoadedProvider
      value={{ ...defaultAppContextLoaded, translate: mockTranslate }}
    >
      <ContactSheet
        edit={edit}
        book={[]}
        walletChain={ChainNameEnum.mainChainName}
        onSave={jest.fn(async () => {})}
      />
    </ContextAppLoadedProvider>,
  );

describe('ContactSheet unmount', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('Tests that the address check never runs when the sheet unmounts before the check delay. The check waits 250 ms.', async () => {
    const check = jest.spyOn(Utils, 'isValidAddress');
    const screen = sheet({ kind: 'new', preset: 'u1pepe', label: '' });
    screen.unmount();
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(check).not.toHaveBeenCalled();
  });

  test('Tests that the ZNS lookup never runs when the sheet unmounts before the lookup delay. The lookup waits 500 ms.', async () => {
    const lookup = jest.spyOn(zns, 'resolveZnsName');
    const screen = sheet({ kind: 'new', preset: 'pepe.zec', label: '' });
    screen.unmount();
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(lookup).not.toHaveBeenCalled();
  });

  test('Tests that a pasted name with an invisible character and a wide dot is saved and shown in its clean form when it resolves.', async () => {
    jest.spyOn(zns, 'resolveZnsName').mockResolvedValue({
      ok: true,
      address: 'u1pepe',
    });
    const screen = sheet({
      kind: 'new',
      preset: '\u200bPepe\uff0ezec',
      label: '',
    });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('addressbook.address.zns').props.children).toBe(
      'ZNS: pepe.zec',
    );
    expect(screen.getByTestId('addressbook.name-field').props.value).toBe(
      'pepe.zec',
    );
  });
});
