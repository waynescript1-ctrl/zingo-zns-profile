/**
 * @format
 */

import 'react-native';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { FilterEnum } from '@app/AppState';
import Filters, { filterOf } from '@screens/History/components/Filters';

describe('History filters', () => {
  test('Tests that the one filter is read back from the flags when several are stored', () => {
    expect(filterOf(null, false, false, false)).toBe('all');
    expect(filterOf(FilterEnum.swaps, false, false, false)).toBe('swaps');
    expect(filterOf(FilterEnum.sent, true, false, false)).toBe('failed');
    expect(filterOf(null, false, true, false)).toBe('memo');
    expect(filterOf(null, false, false, true)).toBe('fund');
  });

  test('Tests that Apply leaves exactly one filter on when a chip is picked', () => {
    const setKind = jest.fn();
    const setFailed = jest.fn();
    const setMemos = jest.fn();
    const setFund = jest.fn();
    const setFunds = jest.fn();
    const close = jest.fn();
    const screen = render(
      <ContextAppLoadedProvider value={defaultAppContextLoaded}>
        <Filters
          closeSheet={close}
          filterKind={FilterEnum.sent}
          setFilterKind={setKind}
          filterFailed={false}
          setFilterFailed={setFailed}
          filterMemos={true}
          setFilterMemos={setMemos}
          filterFund={true}
          setFilterFund={setFund}
          filterWithFunds={true}
          setFilterWithFunds={setFunds}
        />
      </ContextAppLoadedProvider>,
    );
    fireEvent.press(screen.getByTestId('history.filter.swaps'));
    fireEvent.press(screen.getByTestId('history.filter.apply'));
    expect(setKind).toHaveBeenCalledWith(FilterEnum.swaps);
    expect(setFailed).toHaveBeenCalledWith(false);
    expect(setMemos).toHaveBeenCalledWith(false);
    expect(setFund).toHaveBeenCalledWith(false);
    expect(setFunds).toHaveBeenCalledWith(false);
    expect(close).toHaveBeenCalled();
  });

  test('Tests that Apply turns on the Fund memos filter alone when its chip is picked', () => {
    const setKind = jest.fn();
    const setMemos = jest.fn();
    const setFund = jest.fn();
    const screen = render(
      <ContextAppLoadedProvider value={defaultAppContextLoaded}>
        <Filters
          closeSheet={jest.fn()}
          filterKind={FilterEnum.sent}
          setFilterKind={setKind}
          filterFailed={false}
          setFilterFailed={jest.fn()}
          filterMemos={true}
          setFilterMemos={setMemos}
          filterFund={false}
          setFilterFund={setFund}
          filterWithFunds={false}
          setFilterWithFunds={jest.fn()}
        />
      </ContextAppLoadedProvider>,
    );
    fireEvent.press(screen.getByTestId('history.filter.fund'));
    fireEvent.press(screen.getByTestId('history.filter.apply'));
    expect(setFund).toHaveBeenCalledWith(true);
    expect(setMemos).toHaveBeenCalledWith(false);
    expect(setKind).toHaveBeenCalledWith(null);
  });
});
