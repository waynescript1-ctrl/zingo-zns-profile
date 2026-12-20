// The ZNS indexer calls a private lookup makes, JSON-RPC `resolve` by name
// and by address, built and read here for the routes the SDK's own fetch
// cannot take.

import type {
  LookupOutcome,
  LookupRequest,
  LookupResponse,
} from './lookupTransport';
import { carriesSignature } from './znsRecordGate';

export type ZnsNetwork = 'mainnet' | 'testnet';

/** The ZNS indexers zcashname-sdk 0.12 talks to, on the same zcash.me hosts as the profile API. */
export const ZNS_INDEXER: Record<ZnsNetwork, string> = {
  mainnet: 'https://light.zcash.me/zns-mainnet',
  testnet: 'https://light.zcash.me/zns-testnet',
};

/** The `resolve` request for a normalized name. */
export const znsResolveRequest = (
  network: ZnsNetwork,
  name: string,
): LookupRequest => ({
  method: 'POST',
  url: ZNS_INDEXER[network],
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'resolve',
    params: { query: name },
  }),
});

/** The transaction that gave the current holder a ZNS name. */
export type ZnsRegistration = { txid: string; height: number };

/**
 * What a record says about the registration behind it: the registration it
 * starts, `kept` when its action leaves the holder as it was, or `unknown`
 * for an action Zingo does not know.
 */
export type ZnsHold =
  | { kind: 'start'; registration: ZnsRegistration }
  | { kind: 'kept' }
  | { kind: 'unknown' };

/** The actions with which a holder changes a name they keep. */
const KEEPS_HOLDER = new Set(['update', 'list', 'delist']);
/** The actions that hand a name to a holder. */
const STARTS_HOLDER = new Set(['claim', 'register', 'buy', 'sale', 'auction']);
const TXID = /^[0-9a-f]{64}$/;

const fieldOf = (record: unknown, key: string): unknown =>
  typeof record === 'object' && record !== null
    ? (record as Record<string, unknown>)[key]
    : undefined;

/**
 * Reads the hold of an indexer record by its action, txid and height. The
 * indexer writes `last_action` and the SDK `lastAction`, in either case.
 */
export const holdOf = (record: unknown): ZnsHold | undefined => {
  const action =
    fieldOf(record, 'action') ??
    fieldOf(record, 'last_action') ??
    fieldOf(record, 'lastAction');
  const txid = fieldOf(record, 'txid');
  const height = fieldOf(record, 'height');
  if (
    typeof action !== 'string' ||
    typeof txid !== 'string' ||
    !TXID.test(txid) ||
    typeof height !== 'number' ||
    !Number.isSafeInteger(height) ||
    height < 0
  ) {
    return undefined;
  }
  const known = action.toLowerCase();
  return KEEPS_HOLDER.has(known)
    ? { kind: 'kept' }
    : STARTS_HOLDER.has(known)
      ? { kind: 'start', registration: { txid, height } }
      : { kind: 'unknown' };
};

/** The latest registration in a page of a name's events, none when an unknown action is as late. */
export const registrationInEvents = (
  events: unknown,
): ZnsRegistration | undefined => {
  let latest: { registration: ZnsRegistration; id: number } | undefined;
  let unknownHeight = -1;
  for (const event of Array.isArray(events) ? events : []) {
    const hold = holdOf(event);
    const rawHeight = fieldOf(event, 'height');
    const unreadable =
      hold === undefined && typeof fieldOf(event, 'action') === 'string';
    if (
      (hold?.kind === 'unknown' || unreadable) &&
      typeof rawHeight === 'number'
    ) {
      unknownHeight = Math.max(unknownHeight, rawHeight);
    }
    const rawId = fieldOf(event, 'id');
    const id = typeof rawId === 'number' ? rawId : 0;
    if (
      hold?.kind === 'start' &&
      (!latest ||
        hold.registration.height > latest.registration.height ||
        (hold.registration.height === latest.registration.height &&
          id > latest.id))
    ) {
      latest = { registration: hold.registration, id };
    }
  }
  return latest && latest.registration.height > unknownHeight
    ? latest.registration
    : undefined;
};

export type ZnsAnswer =
  | {
      kind: 'address';
      address: string;
      hold?: ZnsHold;
      /** The whole record, kept when it carries a signature, for the signature gate. */
      signed?: unknown;
    }
  | { kind: 'not-found' }
  | { kind: 'malformed' };

/** Reads the indexer's answer to `resolve`. */
export const parseZnsResolve = (response: LookupResponse): ZnsAnswer => {
  if (response.status !== 200) {
    return { kind: 'malformed' };
  }
  try {
    const answer: unknown = JSON.parse(response.body);
    if (
      typeof answer !== 'object' ||
      answer === null ||
      !('result' in answer)
    ) {
      return { kind: 'malformed' };
    }
    const found: unknown = answer.result;
    if (found === null) {
      return { kind: 'not-found' };
    }
    const address =
      typeof found === 'object' && 'address' in found ? found.address : '';
    if (typeof address !== 'string' || address.trim() === '') {
      return { kind: 'malformed' };
    }
    const hold = holdOf(found);
    return {
      kind: 'address',
      address: address.trim(),
      ...(hold ? { hold } : {}),
      ...(carriesSignature(found) ? { signed: found } : {}),
    };
  } catch {
    return { kind: 'malformed' };
  }
};

/** The most events of a name one request asks for. */
export const EVENTS_LIMIT = 50;

/** The `events` request for the newest events of a normalized name. */
export const znsEventsRequest = (
  network: ZnsNetwork,
  name: string,
): LookupRequest => ({
  method: 'POST',
  url: ZNS_INDEXER[network],
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'events',
    params: { name, limit: EVENTS_LIMIT },
  }),
});

/** Reads the latest registration from the indexer's answer to `events`. */
export const parseZnsEvents = (
  response: LookupResponse,
): ZnsRegistration | undefined => {
  if (response.status !== 200) {
    return undefined;
  }
  try {
    const answer: unknown = JSON.parse(response.body);
    return registrationInEvents(fieldOf(fieldOf(answer, 'result'), 'events'));
  } catch {
    return undefined;
  }
};

/** Asks the indexer of `network` for the latest registration of a name with `send`. */
export const askZnsRegistration = async (
  network: ZnsNetwork,
  name: string,
  send: (request: LookupRequest) => Promise<LookupOutcome>,
): Promise<ZnsRegistration | undefined> => {
  const outcome = await send(znsEventsRequest(network, name));
  return outcome.kind === 'answered'
    ? parseZnsEvents(outcome.response)
    : undefined;
};

export type ZnsIndexerAnswer =
  | {
      kind: 'address';
      address: string;
      via: LookupOutcome['route'];
      hold?: ZnsHold;
      signed?: unknown;
    }
  | { kind: 'not-found' }
  | { kind: 'failed'; reason: 'mixnet' | 'network' };

/** Asks the indexer of `network` for a normalized name with `send`. */
export const askZnsIndexer = async (
  network: ZnsNetwork,
  name: string,
  send: (request: LookupRequest) => Promise<LookupOutcome>,
): Promise<ZnsIndexerAnswer> => {
  const outcome = await send(znsResolveRequest(network, name));
  if (outcome.kind === 'failed') {
    return {
      kind: 'failed',
      reason: outcome.route === 'nym' ? 'mixnet' : 'network',
    };
  }
  const answer = parseZnsResolve(outcome.response);
  if (answer.kind === 'malformed') {
    return { kind: 'failed', reason: 'network' };
  }
  return answer.kind === 'address' ? { ...answer, via: outcome.route } : answer;
};

/** The most names one reverse lookup asks the indexer for. */
export const REVERSE_LIMIT = 5;

/** The `resolve` request for the names that point at a unified address. */
export const znsReverseRequest = (
  network: ZnsNetwork,
  address: string,
): LookupRequest => ({
  method: 'POST',
  url: ZNS_INDEXER[network],
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'resolve',
    params: { query: address, limit: REVERSE_LIMIT },
  }),
});

export type ZnsReverse =
  { kind: 'names'; names: string[] } | { kind: 'malformed' };

/** Reads the indexer's answer to a reverse `resolve`. */
export const parseZnsReverse = (response: LookupResponse): ZnsReverse => {
  if (response.status !== 200) {
    return { kind: 'malformed' };
  }
  try {
    const answer: unknown = JSON.parse(response.body);
    if (
      typeof answer !== 'object' ||
      answer === null ||
      !('result' in answer)
    ) {
      return { kind: 'malformed' };
    }
    const found: unknown = answer.result;
    if (found === null) {
      return { kind: 'names', names: [] };
    }
    if (!Array.isArray(found)) {
      return { kind: 'malformed' };
    }
    const names = found.flatMap((entry: unknown) =>
      typeof entry === 'object' &&
      entry !== null &&
      'name' in entry &&
      typeof entry.name === 'string'
        ? [entry.name]
        : [],
    );
    return { kind: 'names', names };
  } catch {
    return { kind: 'malformed' };
  }
};

export type ZnsReverseAnswer =
  | { kind: 'names'; names: string[]; via: LookupOutcome['route'] }
  | { kind: 'failed'; reason: 'mixnet' | 'network' };

/** Asks the indexer of `network` for the names of `address` with `send`. */
export const askZnsReverse = async (
  network: ZnsNetwork,
  address: string,
  send: (request: LookupRequest) => Promise<LookupOutcome>,
): Promise<ZnsReverseAnswer> => {
  const outcome = await send(znsReverseRequest(network, address));
  if (outcome.kind === 'failed') {
    return {
      kind: 'failed',
      reason: outcome.route === 'nym' ? 'mixnet' : 'network',
    };
  }
  const answer = parseZnsReverse(outcome.response);
  return answer.kind === 'malformed'
    ? { kind: 'failed', reason: 'network' }
    : { kind: 'names', names: answer.names, via: outcome.route };
};
