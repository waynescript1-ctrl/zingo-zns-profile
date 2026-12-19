import { cleaned } from './znsName';
import { historyNameOf } from './reverseZns';
import { ChainNameEnum } from '@app/AppState';

/** The bare lowercase name a History search holds, without invisible edges or a suffix. */
export const historyNameQuery = (text: string): string =>
  cleaned(text).toLowerCase().split('.')[0];

/**
 * Whether the History name already kept for `address` contains `query`. It
 * reads the names in memory only and asks no server.
 */
export const historyNameMatches = (
  chainName: ChainNameEnum,
  address: string,
  query: string,
): boolean => {
  const found = historyNameOf(chainName, address);
  return found?.kind === 'named' && found.name.toLowerCase().includes(query);
};
