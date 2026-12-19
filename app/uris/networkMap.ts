// Every outside destination the app talks to, built from the constants the
// request code itself sends to, so the list in Settings cannot drift from it.

import { BlockExplorerEnum, ChainNameEnum } from '@app/AppState';
import { priceSourceUrls } from '@app/price/fiatPrice';
import { MAYANODE_INBOUND_URL } from '@app/swap/mayaShieldedMemo';
import { MIDGARD_HOSTS } from '@app/swap/MidgardClient';
import { SWAPKIT_BASE_URL } from '@app/swap/SwapKitClient';
import Utils from '@app/utils';
import { HOSH_URL } from './fetchServerList';
import { LOOKUP_URL } from './zcashMeProfile';
import { ZNS_INDEXER } from './znsRpc';

/**
 * How a destination meets the Nym mixnet. `payments`: payments go over it and
 * sync does not. `setting`: Private lookups decides. `always`: over it or not
 * at all. `wallet-open`: over it with a wallet open, direct in onboarding.
 * `never`: a direct connection. `browser`: the phone's browser opens it.
 * `entry`: the mixnet itself.
 */
export type NymRoute =
  | 'payments'
  | 'setting'
  | 'always'
  | 'wallet-open'
  | 'never'
  | 'browser'
  | 'entry';

/** The destinations, in the order Settings lists them. */
export type DestinationId =
  | 'lightwalletd'
  | 'nym'
  | 'zns'
  | 'zcashme'
  | 'price'
  | 'servers'
  | 'swap'
  | 'explorer';

/** One outside destination: the hosts it is reached at and its route. */
export type Destination = {
  id: DestinationId;
  hosts: string[];
  nym: NymRoute;
};

/** The host of an https URL, or the text itself when it is none. */
export const hostOf = (url: string): string => {
  const match = url.match(/^[a-z]+:\/\/([^/:?#]+)/i);
  return match ? match[1].toLowerCase() : url;
};

const unique = (urls: string[]): string[] => [
  ...new Set(urls.filter(url => url !== '').map(hostOf)),
];

const explorerUrls = (chain: ChainNameEnum): string[] =>
  Object.values(BlockExplorerEnum).map(explorer =>
    Utils.getBlockExplorerTxIDURL('0'.repeat(64), chain, explorer),
  );

/**
 * The destinations of `chain` with the lightwalletd server at `serverUri`.
 * Zcash.me and swaps are mainnet only, and regtest reaches only its server.
 */
export const networkMap = (
  chain: ChainNameEnum,
  serverUri: string,
): Destination[] => {
  const server: Destination = {
    id: 'lightwalletd',
    hosts: unique([serverUri]),
    nym: 'payments',
  };
  if (chain === ChainNameEnum.regtestChainName) {
    return [server];
  }
  const main = chain === ChainNameEnum.mainChainName;
  const rows: Destination[] = [
    server,
    { id: 'nym', hosts: [], nym: 'entry' },
    {
      id: 'zns',
      hosts: unique([main ? ZNS_INDEXER.mainnet : ZNS_INDEXER.testnet]),
      nym: 'setting',
    },
    { id: 'zcashme', hosts: unique([LOOKUP_URL]), nym: 'setting' },
    { id: 'price', hosts: unique(priceSourceUrls('EUR')), nym: 'always' },
    { id: 'servers', hosts: unique([HOSH_URL]), nym: 'wallet-open' },
    {
      id: 'swap',
      hosts: unique([
        SWAPKIT_BASE_URL,
        ...Object.values(MIDGARD_HOSTS),
        MAYANODE_INBOUND_URL,
      ]),
      nym: 'never',
    },
    { id: 'explorer', hosts: unique(explorerUrls(chain)), nym: 'browser' },
  ];
  return main
    ? rows
    : rows.filter(row => row.id !== 'zcashme' && row.id !== 'swap');
};
