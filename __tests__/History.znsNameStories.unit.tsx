import 'react-native';
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { ChainNameEnum, remoteServer } from '@app/AppState';
import ValueTransferLine from '@screens/History/components/ValueTransferLine';
import {
  SentToAddress,
  SentToZnsName,
  SentToZnsNameViaNym,
} from '@screens/History/components/ValueTransferLine.stories';

const line = (story: typeof SentToZnsName) => {
  const vt = story.args?.vt;
  expect(vt).toBeDefined();
  return render(
    <ContextAppLoadedProvider
      value={{
        ...defaultAppContextLoaded,
        translate: (key: string) => key,
        server: remoteServer(
          'https://zec.rocks:443',
          ChainNameEnum.mainChainName,
        ),
        historyNames: true,
      }}
    >
      <ValueTransferLine
        index={0}
        hairline={false}
        vt={vt ?? SentToAddress.args!.vt!}
        setValueTransferDetailModalShow={jest.fn()}
        registerSwipeable={jest.fn()}
        closeAllSwipeables={jest.fn()}
        closeOtherSwipeables={jest.fn()}
      />
    </ContextAppLoadedProvider>,
  );
};

describe('ValueTransferLine ZNS stories', () => {
  test('Tests that the address story keeps the short address', () => {
    line(SentToAddress);
    expect(screen.queryByText('alice.zcash')).toBeNull();
  });

  test('Tests that the name story renders the name without via Nym', () => {
    line(SentToZnsName);
    expect(screen.getByText('alice.zcash')).toBeTruthy();
    expect(screen.queryByText(/send\.via-nym/)).toBeNull();
  });

  test('Tests that the mixnet story renders the name with via Nym', () => {
    line(SentToZnsNameViaNym);
    expect(screen.getByText('alice.zcash')).toBeTruthy();
    expect(screen.getByText(/send\.via-nym/)).toBeTruthy();
  });
});
