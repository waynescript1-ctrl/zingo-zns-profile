// The lookups behind a name purchase, on the route the private-lookups
// setting picks.

import { ChainNameEnum } from '@app/AppState';
import { currentLookupRoute, lookupOn } from './lookupRoute';
import { networkOf, resolveZnsName } from './resolveZnsName';
import {
  checkAvailability,
  parseZnsStatus,
  znsStatusRequest,
  type Availability,
  type NameLookup,
  type RegistryMatch,
} from './znsRegister';

/** Looks `name` up fresh, as Send does right before a payment. */
export const lookupName = async (
  name: string,
  chain: ChainNameEnum,
): Promise<NameLookup> => {
  const found = await resolveZnsName(`${name}.zec`, chain, { fresh: true });
  if (found.ok) {
    return { kind: 'address', address: found.address };
  }
  if (found.reason === 'not-found') {
    return { kind: 'not-found' };
  }
  return {
    kind: 'failed',
    reason: found.reason === 'mixnet' ? 'mixnet' : 'network',
  };
};

/** Asks the indexer of `chain` whether it serves the pinned registry. */
export const readRegistry = async (
  chain: ChainNameEnum,
): Promise<RegistryMatch | 'mixnet' | 'network'> => {
  const network = networkOf(chain);
  if (!network) {
    return 'network';
  }
  const outcome = await lookupOn(currentLookupRoute())(
    znsStatusRequest(network),
  );
  if (outcome.kind === 'failed') {
    return outcome.reason === 'mixnet' ? 'mixnet' : 'network';
  }
  return parseZnsStatus(network, outcome.response);
};

/** Checks the registry of `chain`, then whether `name` is free there. */
export const nameAvailability = (
  name: string,
  chain: ChainNameEnum,
  isMine: (address: string) => Promise<boolean>,
): Promise<Availability> =>
  checkAvailability(name, {
    registry: () => readRegistry(chain),
    resolve: n => lookupName(n, chain),
    isMine,
  });
