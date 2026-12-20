// The path of the ZNS and Zcash.me lookups. With private lookups on, every
// request travels the Nym mixnet, and a mixnet failure ends the lookup with
// `mixnet`. The module imports nothing from React Native, and the Node proof
// in scripts/nym-lookup-proof runs it with Nym's mixFetch.

import { countRequest, serviceOfUrl } from './requestCounter';

/** Which path a lookup request takes. */
export type LookupRoute = 'nym' | 'clearnet';

export type LookupRequest = {
  method: 'GET' | 'POST';
  url: string;
  headers?: Record<string, string>;
  body?: string;
};

export type LookupResponse = {
  status: number;
  /** The content type, empty when the transport has none to report. */
  contentType: string;
  /** The declared content length, 0 when the transport has none to report. */
  contentLength: number;
  body: string;
};

/**
 * Why a request came back without an answer, by the route it took.
 * `nym-only`: the Nym-only setting refused a direct request before it left.
 */
export type LookupFailure = 'mixnet' | 'network' | 'unsupported' | 'nym-only';

export type LookupOutcome =
  | { kind: 'answered'; route: LookupRoute; response: LookupResponse }
  | { kind: 'failed'; route: LookupRoute; reason: LookupFailure };

/** Sends one request within `timeoutMs` and never throws. */
export type LookupTransport = {
  route: LookupRoute;
  send: (
    request: LookupRequest,
    timeoutMs: number,
    signal?: AbortSignal,
  ) => Promise<LookupOutcome>;
};

/** A clearnet lookup answers in a few seconds or not at all. */
export const CLEARNET_TIMEOUT_MS = 5000;
/** A mixnet lookup can first spend several seconds building its Nym client. */
export const NYM_TIMEOUT_MS = 30000;

/** The route a lookup takes for the private-lookups setting. */
export const routeFor = (privateLookups: boolean): LookupRoute =>
  privateLookups ? 'nym' : 'clearnet';

/** The whole-request deadline for a route. */
export const timeoutFor = (route: LookupRoute): number =>
  route === 'nym' ? NYM_TIMEOUT_MS : CLEARNET_TIMEOUT_MS;

/** Sends `request` on the transport of `route` only, and never throws. */
export const sendLookup = async (
  route: LookupRoute,
  transports: Partial<Record<LookupRoute, LookupTransport>>,
  request: LookupRequest,
  signal?: AbortSignal,
): Promise<LookupOutcome> => {
  const transport = transports[route];
  if (!transport || transport.route !== route) {
    return {
      kind: 'failed',
      route,
      reason: route === 'nym' ? 'unsupported' : 'network',
    };
  }
  const service = serviceOfUrl(request.url);
  if (service) {
    countRequest(service, route);
  }
  try {
    const outcome = await transport.send(request, timeoutFor(route), signal);
    if (outcome.route !== route) {
      return { kind: 'failed', route, reason: failureOn(route) };
    }
    return outcome;
  } catch {
    return { kind: 'failed', route, reason: failureOn(route) };
  }
};

/** The failure a route reports when its request does not come back. */
export const failureOn = (route: LookupRoute): LookupFailure =>
  route === 'nym' ? 'mixnet' : 'network';

/** Resolves `promise`, or `onTimeout()` after `ms`, whichever comes first. */
export const withDeadline = <T>(
  promise: Promise<T>,
  ms: number,
  onTimeout: () => T,
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<T>(resolve => {
      timer = setTimeout(() => resolve(onTimeout()), ms);
    }),
  ]).finally(() => clearTimeout(timer));
};

export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers?: Record<string, string>;
    body?: string;
    signal: AbortSignal;
  },
) => Promise<{
  status: number;
  headers: { get: (name: string) => string | null };
  text: () => Promise<string>;
}>;

/** A transport over a fetch-shaped function for `route`. */
export const fetchTransport = (
  route: LookupRoute,
  fetchImpl: FetchLike,
): LookupTransport => ({
  route,
  send: async (request, timeoutMs, signal) => {
    const controller = new AbortController();
    signal?.addEventListener('abort', () => controller.abort());
    if (signal?.aborted) {
      controller.abort();
    }
    const failed: LookupOutcome = {
      kind: 'failed',
      route,
      reason: failureOn(route),
    };
    const call = (async (): Promise<LookupOutcome> => {
      try {
        const res = await fetchImpl(request.url, {
          method: request.method,
          headers: request.headers,
          body: request.body,
          signal: controller.signal,
        });
        const body = await res.text();
        return {
          kind: 'answered',
          route,
          response: {
            status: res.status,
            contentType: res.headers.get('content-type') ?? '',
            contentLength: Number(res.headers.get('content-length') ?? 0) || 0,
            body,
          },
        };
      } catch {
        return failed;
      }
    })();
    return withDeadline(call, timeoutMs, () => {
      controller.abort();
      return failed;
    });
  },
});
