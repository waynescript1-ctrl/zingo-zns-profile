/**
 * @format
 */

import 'react-native';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import Utils from '@app/utils/Utils';
import { withTiming } from 'react-native-reanimated';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';

import ContactRow from '@screens/AddressBook/components/ContactRow';
import { AddressBookFileClass, ChainNameEnum } from '@app/AppState';
import { duration } from '@app/theme/motion';
import { MARK_RESET_MS } from '@ui/widgets/RowActionMarks';

const alice = new AddressBookFileClass(
  'Alice',
  'u1alice',
  '#e35f36',
  false,
  ChainNameEnum.mainChainName,
  'ZEC',
);

type Handlers = {
  onCopy: jest.Mock;
  onEdit: jest.Mock;
  onDelete: jest.Mock;
  onLeft: jest.Mock;
};

const row = (handlers: Handlers, leaving = false, contact = alice) => {
  const state = {
    ...defaultAppContextLoaded,
    translate: (key: string) => key,
  };
  return render(
    <ContextAppLoadedProvider value={state}>
      <ContactRow
        contact={contact}
        first
        open
        sendable
        swappable={false}
        editable
        flash={false}
        leaving={leaving}
        onToggle={() => {}}
        onSwipe={() => {}}
        onSend={() => {}}
        onSwap={() => {}}
        onCopy={handlers.onCopy}
        onEdit={handlers.onEdit}
        onDelete={handlers.onDelete}
        onLeft={handlers.onLeft}
      />
    </ContextAppLoadedProvider>,
  );
};

const handlers = (): Handlers => ({
  onCopy: jest.fn(),
  onEdit: jest.fn(),
  onDelete: jest.fn(),
  onLeft: jest.fn(),
});

describe('ContactRow actions', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Utils, 'isValidAddress').mockReturnValue(new Promise(() => {}));
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('Tests that Copy copies once and reads Copied until the hold ends when it is tapped. The label then returns to Copy.', () => {
    const calls = handlers();
    const screen = row(calls);
    const copy = screen.getByTestId('addressbook.row.u1alice.copy');
    fireEvent.press(copy);
    expect(calls.onCopy).toHaveBeenCalledTimes(1);
    act(() => {
      jest.advanceTimersByTime(duration.fast);
    });
    expect(copy.props.accessibilityLabel).toBe('addressbook.copied');
    act(() => {
      jest.advanceTimersByTime(duration.hold);
    });
    expect(copy.props.accessibilityLabel).toBe('copy');
  });

  test('Tests that a second tap does nothing when it comes before the first action settles. Copy then Delete runs only the copy.', () => {
    const calls = handlers();
    const screen = row(calls);
    fireEvent.press(screen.getByTestId('addressbook.row.u1alice.copy'));
    fireEvent.press(screen.getByTestId('addressbook.row.u1alice.delete'));
    expect(calls.onCopy).toHaveBeenCalledTimes(1);
    expect(calls.onDelete).not.toHaveBeenCalled();
  });

  test('Tests that Edit opens the editor once and the row takes the next tap when the mark has reset.', () => {
    const calls = handlers();
    const screen = row(calls);
    fireEvent.press(screen.getByTestId('addressbook.row.u1alice.edit'));
    expect(calls.onEdit).toHaveBeenCalledTimes(1);
    act(() => {
      jest.advanceTimersByTime(MARK_RESET_MS);
    });
    fireEvent.press(screen.getByTestId('addressbook.row.u1alice.delete'));
    expect(calls.onDelete).toHaveBeenCalledTimes(1);
  });

  test('Tests that the row reports it has left when its leave animation finishes.', () => {
    const timing = jest.mocked(withTiming);
    timing.mockImplementation((value, _config, done) => {
      done?.(true);
      return value;
    });
    try {
      const calls = handlers();
      row(calls, true);
      expect(calls.onLeft).toHaveBeenCalledTimes(1);
    } finally {
      timing.mockImplementation(value => value);
    }
  });

  test('Tests that the Public tag shows when a QR code gave the TEX address in capitals.', () => {
    const tex = new AddressBookFileClass(
      'Tex',
      'TEX1QQQQQQQQQQQQQQQQQQQQ',
      '#8FB4E6',
      false,
      ChainNameEnum.mainChainName,
      'ZEC',
    );
    const screen = row(handlers(), false, tex);
    expect(
      screen.getByTestId('addressbook.row.TEX1QQQQQQQQQQQQQQQQQQQQ.public'),
    ).toBeTruthy();
  });

  test('Tests that a Sapling contact offers no Edit and shows its info icon when a QR code gave the address in capitals.', () => {
    const sapling = new AddressBookFileClass(
      'Sara',
      'ZS1SARA',
      '#8FB4E6',
      false,
      ChainNameEnum.mainChainName,
      'ZEC',
    );
    const screen = row(handlers(), false, sapling);
    expect(screen.queryByTestId('addressbook.row.ZS1SARA.edit')).toBeNull();
    expect(
      screen.getByTestId('addressbook.row.ZS1SARA.legacy-info'),
    ).toBeTruthy();
  });
});
