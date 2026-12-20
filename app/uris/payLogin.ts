import { Base64 } from 'js-base64';

// Log in by payment. A service learns that a person holds a ZNS name, or
// that they paid, from shielded payments and memos.
//
// Name holder, two payments:
//   1. The service resolves alice.zcash and pays the address a small amount
//      with a challenge memo. Only a holder of that address's viewing key can
//      read the memo.
//   2. The wallet reads the challenge and pays it back to the service with a
//      response memo. The service reads the response with the viewing key of
//      its own address and logs in alice.
// Pay to enter, one payment: the service shows a ZIP 321 request with a
// nonce memo. Whoever pays it gets the session the nonce names.
//
// The wallet side (read a challenge, build the response request, read a
// login request) and a reference verifier for the service live here. The
// verifier keeps its nonces in memory and takes the notes its viewing key
// decrypts as input.

/** Memo tag and protocol version. */
export const LOGIN_TAG = 'ZLOGIN1';
/** The longest a challenge stays valid. */
export const MAX_TTL_S = 600;
/** The largest login payment the wallet accepts: 0.001 ZEC. */
export const MAX_LOGIN_ZATS = 100_000;
/** Seconds of clock skew allowed between service and phone. */
export const SKEW_S = 60;

const SERVICE = /^[a-z0-9](?:[a-z0-9.-]{0,62}[a-z0-9])?$/;
const NONCE = /^[0-9a-f]{32}$/;
const NAME = /^[a-z0-9]{1,62}$/;
const EXPIRY = /^[0-9]{1,12}$/;

/** `challenge`: service to name holder. `response`: wallet back to service. `enter`: pay to enter. */
export type LoginMemoKind = 'challenge' | 'response' | 'enter';

export type LoginMemo = {
  kind: LoginMemoKind;
  service: string;
  nonce: string;
  /** Unix seconds. */
  expires: number;
  /** The bare ZNS name the challenge went to; absent for `enter`. */
  name?: string;
};

export type LoginError =
  | 'not-login'
  | 'malformed'
  | 'expired'
  | 'too-long'
  | 'amount'
  | 'address';

/** The memo text of `memo`. */
export const loginMemoText = (memo: LoginMemo): string =>
  [LOGIN_TAG, memo.kind, memo.service, memo.nonce, String(memo.expires)]
    .concat(memo.name ? [memo.name] : [])
    .join(' ');

/**
 * Reads a login memo. Zingo appends "Reply to:" and an address to a memo, so
 * the parser reads the first line.
 */
export const parseLoginMemo = (
  memo: string,
): { ok: true; memo: LoginMemo } | { ok: false; error: LoginError } => {
  const line = memo.split('\n', 1)[0];
  if (!line.startsWith(`${LOGIN_TAG} `)) {
    return { ok: false, error: 'not-login' };
  }
  const parts = line.split(' ');
  const [, kind, service, nonce, expires, name] = parts;
  const named = kind === 'challenge' || kind === 'response';
  if (
    (kind !== 'challenge' && kind !== 'response' && kind !== 'enter') ||
    parts.length !== (named ? 6 : 5) ||
    !SERVICE.test(service) ||
    !NONCE.test(nonce) ||
    !EXPIRY.test(expires) ||
    (named && !NAME.test(name))
  ) {
    return { ok: false, error: 'malformed' };
  }
  return {
    ok: true,
    memo: {
      kind,
      service,
      nonce,
      expires: Number(expires),
      ...(named ? { name } : {}),
    },
  };
};

/** True while `memo` is valid at `nowS` and expires no later than `MAX_TTL_S` plus skew from now. */
export const isLive = (memo: LoginMemo, nowS: number): boolean =>
  memo.expires >= nowS - SKEW_S && memo.expires <= nowS + MAX_TTL_S + SKEW_S;

/** The ZIP 321 request that pays `zats` to `address` with `memo`. */
export const loginRequestUri = (
  address: string,
  zats: number,
  memo: LoginMemo,
): string => {
  const whole = Math.floor(zats / 1e8);
  const frac = String(zats % 1e8).padStart(8, '0').replace(/0+$/, '');
  const amount = frac ? `${whole}.${frac}` : `${whole}`;
  return (
    `zcash:${address}?amount=${amount}` +
    `&memo=${Base64.encodeURI(loginMemoText(memo))}` +
    `&label=${encodeURIComponent(`Log in to ${memo.service}`)}`
  );
};

/**
 * What the wallet shows for an incoming memo that holds a challenge, and the
 * request that answers it. The wallet answers only a live challenge for the
 * name the user holds, and only with a payment at or under `MAX_LOGIN_ZATS`.
 */
export const answerChallenge = (
  incomingMemo: string,
  ownName: string,
  serviceAddress: string,
  zats: number,
  nowS: number,
): { ok: true; uri: string; service: string } | { ok: false; error: LoginError } => {
  const read = parseLoginMemo(incomingMemo);
  if (!read.ok) {
    return read;
  }
  const c = read.memo;
  if (c.kind !== 'challenge' || c.name !== ownName) {
    return { ok: false, error: 'malformed' };
  }
  if (!isLive(c, nowS)) {
    return { ok: false, error: 'expired' };
  }
  if (!Number.isSafeInteger(zats) || zats < 0 || zats > MAX_LOGIN_ZATS) {
    return { ok: false, error: 'amount' };
  }
  if (!/^[0-9a-z]+$/i.test(serviceAddress)) {
    return { ok: false, error: 'address' };
  }
  return {
    ok: true,
    service: c.service,
    uri: loginRequestUri(serviceAddress, zats, { ...c, kind: 'response' }),
  };
};

/** A pay-to-enter request read from the memo of a scanned ZIP 321 request. */
export const readEnterRequest = (
  memo: string,
  zats: number,
  nowS: number,
): { ok: true; memo: LoginMemo } | { ok: false; error: LoginError } => {
  const read = parseLoginMemo(memo);
  if (!read.ok) {
    return read;
  }
  if (read.memo.kind !== 'enter') {
    return { ok: false, error: 'malformed' };
  }
  if (!isLive(read.memo, nowS)) {
    return { ok: false, error: 'expired' };
  }
  if (!Number.isSafeInteger(zats) || zats <= 0 || zats > MAX_LOGIN_ZATS) {
    return { ok: false, error: 'amount' };
  }
  return read;
};

/** A note the service's viewing key decrypted on its own address. */
export type IncomingNote = {
  txid: string;
  memo: string;
  zats: number;
};

export type VerifyResult =
  | { ok: true; kind: 'name'; name: string; nonce: string }
  | { ok: true; kind: 'enter'; nonce: string }
  | {
      ok: false;
      reason:
        | 'not-login'
        | 'malformed'
        | 'wrong-service'
        | 'unknown-nonce'
        | 'expired'
        | 'replay'
        | 'underpaid'
        | 'wrong-kind'
        | 'wrong-name';
    };

type Pending = { kind: 'challenge' | 'enter'; name?: string; expires: number };

export type VerifierOptions = {
  service: string;
  /** Smallest payment that counts, in zatoshis. */
  minZats: number;
  ttlS?: number;
  now: () => number;
  /** 16 random bytes. */
  random: () => Uint8Array;
};

const hex = (bytes: Uint8Array): string =>
  Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

/**
 * A verifier with single-use nonces. `challenge` makes the memo the service
 * sends to a name's address; `enter` makes a pay-to-enter memo; `accept`
 * checks one decrypted note. A nonce logs in once; a txid counts once.
 */
export const createVerifier = (options: VerifierOptions) => {
  if (!SERVICE.test(options.service)) {
    throw new Error('service');
  }
  const ttl = Math.min(options.ttlS ?? 300, MAX_TTL_S);
  const pending = new Map<string, Pending>();
  const used = new Set<string>();
  const seenTx = new Set<string>();

  const issue = (kind: 'challenge' | 'enter', name?: string): LoginMemo => {
    const bytes = options.random();
    if (bytes.length !== 16) {
      throw new Error('random');
    }
    const nonce = hex(bytes);
    if (pending.has(nonce) || used.has(nonce)) {
      throw new Error('nonce');
    }
    const expires = Math.floor(options.now()) + ttl;
    pending.set(nonce, { kind, name, expires });
    return { kind, service: options.service, nonce, expires, name };
  };

  return {
    challenge: (name: string): LoginMemo => {
      if (!NAME.test(name)) {
        throw new Error('name');
      }
      return issue('challenge', name);
    },
    enter: (): LoginMemo => issue('enter'),
    accept: (note: IncomingNote): VerifyResult => {
      const read = parseLoginMemo(note.memo);
      if (!read.ok) {
        return {
          ok: false,
          reason: read.error === 'not-login' ? 'not-login' : 'malformed',
        };
      }
      const m = read.memo;
      if (m.service !== options.service) {
        return { ok: false, reason: 'wrong-service' };
      }
      if (seenTx.has(note.txid) || used.has(m.nonce)) {
        return { ok: false, reason: 'replay' };
      }
      const p = pending.get(m.nonce);
      if (!p) {
        return { ok: false, reason: 'unknown-nonce' };
      }
      if (Math.floor(options.now()) > p.expires) {
        pending.delete(m.nonce);
        return { ok: false, reason: 'expired' };
      }
      const wanted = p.kind === 'challenge' ? 'response' : 'enter';
      if (m.kind !== wanted) {
        return { ok: false, reason: 'wrong-kind' };
      }
      if (p.kind === 'challenge' && m.name !== p.name) {
        return { ok: false, reason: 'wrong-name' };
      }
      if (!Number.isSafeInteger(note.zats) || note.zats < options.minZats) {
        return { ok: false, reason: 'underpaid' };
      }
      pending.delete(m.nonce);
      used.add(m.nonce);
      seenTx.add(note.txid);
      return p.kind === 'challenge' && p.name
        ? { ok: true, kind: 'name', name: p.name, nonce: m.nonce }
        : { ok: true, kind: 'enter', nonce: m.nonce };
    },
    /** Open challenges, for tests and for a service that prunes. */
    pendingCount: (): number => pending.size,
  };
};
