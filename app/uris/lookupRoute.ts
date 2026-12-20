import { mixnetHttp } from '@app/walletBackend/utils/mixnetHttp';
import {
  LookupOutcome,
  LookupRequest,
  LookupRoute,
  LookupTransport,
  fetchTransport,
  routeFor,
  sendLookup,
  withDeadline,
} from './lookupTransport';

/** The Nym transport over the proxy the native module hosts. */
export const nativeNymTransport: LookupTransport = {
  route: 'nym',
  send: async (request, timeoutMs) => {
    const failed: LookupOutcome = {
      kind: 'failed',
      route: 'nym',
      reason: 'mixnet',
    };
    const answer = await withDeadline(
      mixnetHttp(request, timeoutMs),
      timeoutMs,
      () => ({ kind: 'failed', message: 'deadline' }) as const,
    );
    if (answer.kind === 'unsupported') {
      return { kind: 'failed', route: 'nym', reason: 'unsupported' };
    }
    if (answer.kind === 'failed') {
      return failed;
    }
    const { status, contentType, body } = answer;
    return {
      kind: 'answered',
      route: 'nym',
      response: { status, contentType, contentLength: 0, body },
    };
  },
};

const defaults: Record<LookupRoute, LookupTransport> = {
  nym: nativeNymTransport,
  clearnet: fetchTransport('clearnet', (url, init) => fetch(url, init)),
};

let transports: Partial<Record<LookupRoute, LookupTransport>> = defaults;
let privateLookups = false;
let nymOnly = false;

/** Sets whether name lookups travel the Nym mixnet. */
export const setPrivateLookups = (on: boolean): void => {
  privateLookups = on;
};

/**
 * Sets Nym only. While it is on, no lookup goes direct: a request on the
 * clearnet route is refused before any transport sees it, so with Nym off or
 * failing the lookup fails instead of falling back to the open internet.
 */
export const setNymOnly = (on: boolean): void => {
  nymOnly = on;
};

/** Whether Nym only is on. */
export const nymOnlyOn = (): boolean => nymOnly;

/** Whether Nym only refuses a lookup on `route`. */
export const refusesDirect = (route: LookupRoute): boolean =>
  nymOnly && route === 'clearnet';

/** The outcome of a direct request that Nym only refused. */
const refused = (route: LookupRoute): LookupOutcome => ({
  kind: 'failed',
  route,
  reason: 'nym-only',
});

/** Sends on `route`, unless Nym only refuses it. */
const guardedSend = (
  route: LookupRoute,
  request: LookupRequest,
  signal?: AbortSignal,
): Promise<LookupOutcome> =>
  refusesDirect(route)
    ? Promise.resolve(refused(route))
    : sendLookup(route, transports, request, signal);

/** The route name lookups take now. */
export const currentLookupRoute = (): LookupRoute => routeFor(privateLookups);

/** Replaces the transports, or restores the defaults when called without any. */
export const setLookupTransports = (
  next: Partial<Record<LookupRoute, LookupTransport>> = defaults,
): void => {
  transports = next;
};

/** A sender that takes `route` whatever the setting says, with no other route to fall back on. */
export const lookupOn =
  (route: LookupRoute) =>
  (request: LookupRequest, signal?: AbortSignal): Promise<LookupOutcome> =>
    guardedSend(route, request, signal);

/** A mixnet answer that came back after private lookups were turned off reads as no answer. */
export const dropLateNym = (outcome: LookupOutcome): LookupOutcome =>
  outcome.route === 'nym' && outcome.kind === 'answered' && !privateLookups
    ? { kind: 'failed', route: 'nym', reason: 'mixnet' }
    : outcome;

/** Sends a lookup request on the route the setting picks, and drops a mixnet answer the setting no longer wants. */
export const lookup = (
  request: LookupRequest,
  signal?: AbortSignal,
): Promise<LookupOutcome> =>
  guardedSend(currentLookupRoute(), request, signal).then(dropLateNym);
