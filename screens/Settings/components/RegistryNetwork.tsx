import React, { useContext } from 'react';
import Text from '@ui/primitives/Text';
import { ContextAppLoaded } from '@app/context';
import { ChainNameEnum } from '@app/AppState';

type Props = { chain: ChainNameEnum };

/** The ZNS registry the wallet's network reads names from, on mainnet and testnet only. */
const RegistryNetwork = ({ chain }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  if (
    chain !== ChainNameEnum.mainChainName &&
    chain !== ChainNameEnum.testChainName
  ) {
    return undefined;
  }
  return (
    <Text testID="settings.zns-network" variant="caption" tone="muted">
      {
        translate(
          chain === ChainNameEnum.testChainName
            ? 'settings.zns-network-test'
            : 'settings.zns-network-main',
        ) as string
      }
    </Text>
  );
};

export default RegistryNetwork;
