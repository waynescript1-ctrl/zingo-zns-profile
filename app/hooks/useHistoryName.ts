import { useContext, useEffect, useSyncExternalStore } from 'react';
import { ContextAppLoaded } from '@app/context';
import {
  historyNameOf,
  requestHistoryName,
  subscribeHistoryNames,
} from '@app/uris/reverseZns';

/** The checked ZNS name of a paid address, once known, while History names are on. */
export function useHistoryName(
  address: string | undefined,
): { name: string; via?: 'nym' } | undefined {
  const { historyNames, server } = useContext(ContextAppLoaded);
  const asking = historyNames && !!address;
  const chainName = server.chainName;
  useEffect(() => {
    if (asking && address) {
      requestHistoryName(chainName, address);
    }
  }, [asking, address, chainName]);
  const found = useSyncExternalStore(subscribeHistoryNames, () =>
    asking && address ? historyNameOf(chainName, address) : undefined,
  );
  return found?.kind === 'named' ? found : undefined;
}
