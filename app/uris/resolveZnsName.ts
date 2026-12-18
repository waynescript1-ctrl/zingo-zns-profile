import { ZNS } from 'zcashname-sdk';
import { ChainNameEnum } from '@app/AppState';
import { znsName } from './znsName';

// Zcash Name Service (ZNS) resolution for the Send recipient field.
//
// The wallet downloads the whole registry from the ZNS indexer and looks the
// name up on the device. The indexer sees only that this IP downloaded the
// list. The download is a clearnet request outside the mixnet.
//
// The download pages through the registry 500 names at a time and stops
// after 40 pages (20 000 names). A registry past that size resolves as
// `network`, and the name stays on the device.
//
// Expired names resolve like live ones. The indexer drops released names from
// the list, and `resolveName` in the SDK applies no expiry check either.
//
// zingo-pc drives this same SDK from its Electron main process because its
// renderer cannot reach the network (CSP, CORS from file://, sandboxing).
// React Native reaches the network itself and calls the SDK directly here.

const RESOLVE_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 5 * 60 * 1000;
const FRESH_TTL_MS = 60 * 1000;
const PAGE_SIZE = 500;
const MAX_PAGES = 40;

export type ZnsResolution =
  | { ok: true; address: string }
  | { ok: false; reason: 'not-found' | 'network' | 'unsupported-chain' };

type Directory =
  | { kind: 'directory'; addresses: ReadonlyMap<string, string> }
  | { kind: 'error' };

const clients: Map<ChainNameEnum, ZNS> = new Map();

/** The SDK client for `chainName`, or undefined on a chain with no indexer. */
const clientFor = (chainName: ChainNameEnum): ZNS | undefined => {
  const network =
    chainName === ChainNameEnum.mainChainName
      ? 'mainnet'
      : chainName === ChainNameEnum.testChainName
        ? 'testnet'
        : undefined;
  if (!network) {
    return undefined;
  }
  const cached = clients.get(chainName);
  if (cached) {
    return cached;
  }
  const client = new ZNS({ network });
  clients.set(chainName, client);
  return client;
};

export { isSameZnsAlias, isZnsAlias } from './znsName';

/** Downloaded registries by chain with the time of the download, held in memory only. */
const cache: Map<
  ChainNameEnum,
  { addresses: ReadonlyMap<string, string>; at: number }
> = new Map();

/** The download each chain is waiting on, shared by concurrent lookups. */
const pending: Map<ChainNameEnum, Promise<Directory>> = new Map();

/** Forgets every cached registry. */
export const clearZnsCache = (): void => {
  cache.clear();
  pending.clear();
};

/**
 * Resolves "alice.zcash" or "alice.zec" to its unified address in a registry
 * downloaded within five minutes, or within 60 s when `fresh` is set.
 */
export const resolveZnsName = async (
  alias: string,
  chainName: ChainNameEnum,
  { fresh = false }: { fresh?: boolean } = {},
): Promise<ZnsResolution> => {
  const name = znsName(alias);
  if (!name) {
    return { ok: false, reason: 'not-found' };
  }
  const client = clientFor(chainName);
  if (!client) {
    return { ok: false, reason: 'unsupported-chain' };
  }
  const directory = await directoryFor(client, chainName, fresh);
  if (directory.kind === 'error') {
    return { ok: false, reason: 'network' };
  }
  const address = directory.addresses.get(name);
  return address ? { ok: true, address } : { ok: false, reason: 'not-found' };
};

/** The registry of `chainName` from the cache, a shared download or a new one. */
const directoryFor = (
  client: ZNS,
  chainName: ChainNameEnum,
  fresh: boolean,
): Promise<Directory> => {
  const cached = cache.get(chainName);
  const age = fresh ? FRESH_TTL_MS : CACHE_TTL_MS;
  if (cached && Date.now() - cached.at < age) {
    return Promise.resolve({ kind: 'directory', addresses: cached.addresses });
  }
  const shared = pending.get(chainName);
  if (shared) {
    return shared;
  }
  const download = withDeadline(downloadAll(client)).then(directory => {
    if (pending.get(chainName) === download) {
      pending.delete(chainName);
      if (directory.kind === 'directory') {
        cache.set(chainName, {
          addresses: directory.addresses,
          at: Date.now(),
        });
      }
    }
    return directory;
  });
  pending.set(chainName, download);
  return download;
};

/** Pages through the whole registry and maps each name to its address. */
const downloadAll = async (client: ZNS): Promise<Directory> => {
  const addresses: Map<string, string> = new Map();
  for (let page = 0; page < MAX_PAGES; page++) {
    const registrations = await client.listAllRegistrations(
      PAGE_SIZE,
      page * PAGE_SIZE,
    );
    for (const registration of registrations) {
      if (registration.address) {
        addresses.set(registration.name, registration.address);
      }
    }
    if (registrations.length < PAGE_SIZE) {
      return { kind: 'directory', addresses };
    }
  }
  return { kind: 'error' };
};

/** Settles `download` within the 5 s deadline, turning a throw or a late answer into an error. */
const withDeadline = async (
  download: Promise<Directory>,
): Promise<Directory> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Directory>(done => {
    timer = setTimeout(() => done({ kind: 'error' }), RESOLVE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([download, late]);
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timer);
  }
};

export default resolveZnsName;
