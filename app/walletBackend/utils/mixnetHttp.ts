import { NativeModules } from 'react-native';

import { callFfi } from '@app/walletBackend/ffi';

type MixnetHttpModule = {
  mixnetHttpRequest?: (
    method: string,
    url: string,
    headersJson: string,
    body: string,
    timeoutMs: number,
  ) => Promise<string>;
};

export type MixnetHttpRequest = {
  method: 'GET' | 'POST';
  url: string;
  headers?: Record<string, string>;
  body?: string;
};

export type MixnetHttpOutcome =
  | { kind: 'answered'; status: number; contentType: string; body: string }
  | { kind: 'unsupported' }
  | { kind: 'failed'; message: string };

/** Reads the native answer when its status is an integer and its content type and body are strings. */
export function parseMixnetHttp(raw: string): MixnetHttpOutcome {
  try {
    const answer: unknown = JSON.parse(raw);
    if (typeof answer === 'object' && answer !== null) {
      const { status, contentType, body } = answer as Record<string, unknown>;
      if (
        typeof status === 'number' &&
        Number.isInteger(status) &&
        typeof contentType === 'string' &&
        typeof body === 'string'
      ) {
        return { kind: 'answered', status, contentType, body };
      }
    }
    return { kind: 'failed', message: 'malformed mixnet answer' };
  } catch (error: unknown) {
    return { kind: 'failed', message: String(error) };
  }
}

/** True when the native module can send a lookup over the mixnet. */
export function mixnetLookupsAvailable(
  module: MixnetHttpModule = NativeModules.NymTransportModule ?? {},
): boolean {
  return typeof module.mixnetHttpRequest === 'function';
}

/** Sends one https GET or POST over the Nym proxy the native module hosts. */
export async function mixnetHttp(
  request: MixnetHttpRequest,
  timeoutMs: number,
  module: MixnetHttpModule = NativeModules.NymTransportModule ?? {},
): Promise<MixnetHttpOutcome> {
  if (typeof module.mixnetHttpRequest !== 'function') {
    return { kind: 'unsupported' };
  }
  const answer = await callFfi(
    module.mixnetHttpRequest(
      request.method,
      request.url,
      JSON.stringify(request.headers ?? {}),
      request.body ?? '',
      timeoutMs,
    ),
  );
  return answer.ok
    ? parseMixnetHttp(answer.value)
    : { kind: 'failed', message: answer.error.message };
}
