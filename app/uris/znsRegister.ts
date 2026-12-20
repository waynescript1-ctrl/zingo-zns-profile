/* eslint-disable no-bitwise */
// ZNS registration requests as zcashname-sdk 0.19.0 writes them
// (zcashme/zns-resolver b5a1ccb, sdk/typescript/src/zns.ts) and the mint in
// zcashme/zns-mint 2f78eab reads them. The wallet pins SDK 0.12 for lookups,
// which has none of this, so the formats live here and the tests hold them to
// the SDK's own vectors.

import { Base64 } from 'js-base64';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { ValueTransferType } from '@app/AppState';
import { ValueTransferKindEnum } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import type { LookupRequest, LookupResponse } from './lookupTransport';
import { ZNS_INDEXER, type ZnsNetwork } from './znsRpc';
import { cleaned } from './znsName';

/** A registration term: 1 to 99 whole years, or forever. */
export type ZnsTerm = { years: number } | 'forever';

/** The treasury each network's mint takes requests at (`ZNS_NETWORKS` in SDK 0.19.0). */
export const ZNS_TREASURY: Record<ZnsNetwork, string> = {
  testnet:
    'utest1tquw9k9qlsphhf30tau2qh758vfvf7xkvjea3rlc5mj4cjscgzfzgjeafjnl7r8tvv0akq3v2ze5q0azf4lnd4vf7kusrfensdsrr7tsgruvuqk0dv0hepnrk0pzgz3fj0mxc0lr29yf65nkwvw74gzep4792rkqa769lxl0sua09s0r',
  mainnet:
    'u1f68wxdxsrswjl04kcc397a9ljedg88rl8dgazrk8l9v8jx6t3gqsktvqyvmc3ypgf4pum03q4ftvy5s0fe803nrxm8kw6dgzlvnv83nv',
};

/** The registry viewing key each network's indexer must serve (`ZNS_NETWORKS` in SDK 0.19.0). */
export const ZNS_VIEWING_KEY: Record<ZnsNetwork, string> = {
  testnet:
    'uviewtest1gkq78nsemsvs4qekadrv6qlqdmvcv2cct8k3c8cwycedpk90p8rtkx24qe8q73gg2ark8crqmmaavrerf7cxu0sp50an54crmeaalfxl72aetxnr89ksad4lvxzmnkyejhhwn65euzamt9wsukgfemeayhcesreasarmq600lfeju3qenh05e5e5cz6nhhsw3cfdcd3d08d0nxswxmkkxl2fq0hzv6t5dm3ftnz4y76236a49v3us4uq2tlsewf86tjtfwm6kue348me04rm7dw6uawv8myw7t5tyx2t453clhjz5f55lvh7hnvr8g8zt8lf4sy5rzq23ntp7g5ly6kyz2nkwfek06llhjtuz2fft9rg6cuuwg4n7299vajnmq6swg3sf563r0jjzuwuvfpjhmfmydar9dcu3fkuawt6u8qu08vhg5mthrcggrjuhht6f0perh0tqmdfrtgzvhjymay7h9ymvfxgd4r56uz6zrsf5gnvw5jy',
  mainnet:
    'uview1209ld9y4fr2sel9q87kfjg7xm2sy53e3qf7dvcw3w8jwhhjpldl8z0vk0a6hveg4jk7xcn0rc9mr8yg77djfpc0uxrm5pqzt8q7ul4w0nvs3x5q9vmk9nm2crywtqaealek4mp47ur7ywu7g4g4xcdlwv6gnqzvu5panv5je2ps6rxmx4856unlt5wde8fpz8uhrqchmwhn2j252h3cyx5phad877xezerm6ex8l5kcfjw02ll7m0nspfufamh3ae9ea48395elptspnv6vvc70j2gcjrdze9syt8kpr2kc67flvg8687thdkpha7lpt9r4p9wjty90q2v2yjanqsr2zrecrqs7lfx9cpkmshf7jyh2vvwfqnyzwtpuy7p72hm2mjhperdafvm9u5rwa6s6urcy0uw30f687e3jnmas45qfqtwyz39kf6kxklfrdn7t4hkz56jegmlr8s8hwmt9wa8vz8zlmm76lrmzyj82nzpeqfu572njq',
};

/** What the mint charges to open an update challenge, in zatoshis. */
export const CHALLENGE_FEE_ZATS = 100_000;
/** What the reply to an address-only update pays: the mint keeps it. */
export const ADDRESS_REPLY_ZATS = 10_000;
/** How long the mint holds an update challenge open, in seconds (`D_OTP`). */
export const OTP_SECONDS = 1800;
/** The share added to a quote, in basis points, over the rate the wallet read. */
export const QUOTE_MARGIN_BPS = 300;

const ZATS_PER_ZEC = 100_000_000;
const MAX_TERM_YEARS = 99;
const SIX_DIGITS = /^\d{6}$/;
/** The protocol allows 63 characters; Send reads names up to 62. */
const NAME = /^[a-z0-9]{1,62}$/;
const PROTOCOL_NAME = /^[a-z0-9]{1,63}$/;
const SUFFIX = /\.(?:zcash|zec)$/i;
const ADDRESS_PREFIX =
  /^(u1|utest|uregtest|zs|ztestsapling|zregtestsapling|t1|t3|tm|tex)/i;

/** Why a typed name cannot be registered. */
export type NameRefusal = 'empty' | 'characters' | 'length' | 'address';

export type RegistrableName =
  { kind: 'name'; name: string } | { kind: 'refused'; why: NameRefusal };

/** Reads typed text as a name to register: the bare name in lower case, without a `.zec` or `.zcash` suffix. */
export const registrableName = (text: string): RegistrableName => {
  const name = cleaned(text).replace(SUFFIX, '').toLowerCase();
  if (name === '') {
    return { kind: 'refused', why: 'empty' };
  }
  if (!/^[a-z0-9]+$/.test(name)) {
    return { kind: 'refused', why: 'characters' };
  }
  if (!NAME.test(name)) {
    return { kind: 'refused', why: 'length' };
  }
  if (ADDRESS_PREFIX.test(name)) {
    return { kind: 'refused', why: 'address' };
  }
  return { kind: 'name', name };
};

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BECH32M = 0x2bc830a3;

const polymod = (values: number[]): number => {
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    GEN.forEach((g, i) => {
      if ((top >>> i) & 1) {
        chk ^= g;
      }
    });
  }
  return chk >>> 0;
};

/** True when `text` is lower-case bech32m with human-readable part `hrp`. */
const isBech32m = (text: string, hrp: string): boolean => {
  if (!text.startsWith(`${hrp}1`)) {
    return false;
  }
  const data = [...text.slice(hrp.length + 1)].map(c => CHARSET.indexOf(c));
  if (data.length < 6 || data.some(d => d < 0)) {
    return false;
  }
  const expanded = [
    ...[...hrp].map(c => c.charCodeAt(0) >> 5),
    0,
    ...[...hrp].map(c => c.charCodeAt(0) & 31),
  ];
  return polymod([...expanded, ...data]) === BECH32M;
};

/** The unified-address lengths the mint accepts on mainnet: Orchard, with Sapling and transparent or without. */
const MAINNET_UA_LENGTHS = [106, 141, 178, 213];

/** True when the mint of `network` accepts `ua` in a request, by the SDK's length and checksum rule. */
export const isRequestAddress = (ua: string, network: ZnsNetwork): boolean => {
  const hrp = network === 'mainnet' ? 'u' : 'utest';
  const extra = network === 'mainnet' ? 0 : 4;
  return (
    ua === ua.toLowerCase() &&
    MAINNET_UA_LENGTHS.some(n => n + extra === ua.length) &&
    isBech32m(ua, hrp)
  );
};

const networkOfUa = (ua: string): ZnsNetwork =>
  ua.startsWith('utest1') ? 'testnet' : 'mainnet';

const termField = (term: ZnsTerm): string => {
  if (term === 'forever') {
    return 'forever';
  }
  if (
    !Number.isInteger(term.years) ||
    term.years < 1 ||
    term.years > MAX_TERM_YEARS
  ) {
    throw new Error('ZNS: a term is 1-99 years, or forever.');
  }
  return `${term.years}y`;
};

const requireNameAndUa = (name: string, ua: string): void => {
  if (!PROTOCOL_NAME.test(name)) {
    throw new Error(
      'ZNS: a name is 1-63 characters: lowercase letters and digits only.',
    );
  }
  if (!isRequestAddress(ua, networkOfUa(ua))) {
    throw new Error('ZNS: not a unified address the mint accepts.');
  }
};

/** `ZNS:claim:<term>:<name>:<ua>`, with a six-digit access code before the term for a protected name. */
export const claimMemo = (input: {
  name: string;
  ua: string;
  term: ZnsTerm;
  accessCode?: string;
}): string => {
  const { name, ua, accessCode } = input;
  if (accessCode !== undefined && !SIX_DIGITS.test(accessCode)) {
    throw new Error('ZNS: the access code is six digits.');
  }
  const term = termField(input.term);
  requireNameAndUa(name, ua);
  return accessCode === undefined
    ? `ZNS:claim:${term}:${name}:${ua}`
    : `ZNS:claim:${accessCode}:${term}:${name}:${ua}`;
};

/** `ZNS:update:<term or none>:<name>:<ua>`: `ua` is where the name points after the update. */
export const updateMemo = (input: {
  name: string;
  ua: string;
  term?: ZnsTerm;
}): string => {
  const { name, ua } = input;
  const term = input.term === undefined ? 'none' : termField(input.term);
  requireNameAndUa(name, ua);
  return `ZNS:update:${term}:${name}:${ua}`;
};

/** The update challenge the mint sends to the name's address. */
export type OtpChallenge = {
  code: string;
  name: string;
  action: 'update' | 'release';
  ua: string;
};

/** `ZNS:otp:<code>:<name>:<action>:<ua>`, the text the wallet sends back to the treasury. */
export const otpMemo = (challenge: OtpChallenge): string => {
  if (!SIX_DIGITS.test(challenge.code)) {
    throw new Error('ZNS: the OTP code is six digits.');
  }
  requireNameAndUa(challenge.name, challenge.ua);
  return `ZNS:otp:${challenge.code}:${challenge.name}:${challenge.action}:${challenge.ua}`;
};

/** Reads an update or release challenge, ignoring memo padding. */
export const parseOtpMemo = (text: string): OtpChallenge | undefined => {
  const parts = text.replace(/\0+$/, '').split(':');
  if (parts.length !== 6 || parts[0] !== 'ZNS' || parts[1] !== 'otp') {
    return undefined;
  }
  const [, , code, name, action, ua] = parts;
  return SIX_DIGITS.test(code) &&
    PROTOCOL_NAME.test(name) &&
    (action === 'update' || action === 'release') &&
    isRequestAddress(ua, networkOfUa(ua))
    ? { code, name, action, ua }
    : undefined;
};

/** A request memo the treasury acts on, as read back from its text. */
export type ZnsRequest =
  | { action: 'claim'; name: string; ua: string; term: ZnsTerm }
  | { action: 'update'; name: string; ua: string; term?: ZnsTerm }
  | { action: 'otp'; challenge: OtpChallenge };

type TermField = { kind: 'term'; term?: ZnsTerm } | { kind: 'bad' };

const readTerm = (field: string, none: boolean): TermField => {
  if (none && field === 'none') {
    return { kind: 'term' };
  }
  if (field === 'forever') {
    return { kind: 'term', term: 'forever' };
  }
  const years = /^([1-9]\d?)y$/.exec(field);
  return years
    ? { kind: 'term', term: { years: Number(years[1]) } }
    : { kind: 'bad' };
};

/** Reads a registration, an update or a challenge reply the mint would act on. */
export const parseRequestMemo = (text: string): ZnsRequest | undefined => {
  const parts = text.replace(/\0+$/, '').split(':');
  const [zns, action, field, name, ua] = parts;
  if (zns !== 'ZNS') {
    return undefined;
  }
  if (action === 'otp') {
    const challenge = parseOtpMemo(text);
    return challenge ? { action: 'otp', challenge } : undefined;
  }
  if (
    parts.length !== 5 ||
    !PROTOCOL_NAME.test(name) ||
    !isRequestAddress(ua, networkOfUa(ua))
  ) {
    return undefined;
  }
  const read = readTerm(field, action === 'update');
  if (read.kind === 'bad') {
    return undefined;
  }
  if (action === 'claim') {
    return read.term ? { action, name, ua, term: read.term } : undefined;
  }
  if (action === 'update') {
    return read.term
      ? { action, name, ua, term: read.term }
      : { action, name, ua };
  }
  return undefined;
};

/** The yearly dollar price by name length, `ZNS_PRICING` in SDK 0.19.0. */
const ANNUAL_USD = [12_480, 2_720, 920, 472, 188, 112, 48, 32, 24];
const MINIMUM_USD = 18;

/** The dollar price of `name` for `term`: forever is four years. */
export const priceUsd = (name: string, term: ZnsTerm): number => {
  const annual = ANNUAL_USD[Math.max(1, name.length) - 1] ?? MINIMUM_USD;
  return term === 'forever' ? annual * 4 : annual * term.years;
};

/**
 * The zatoshis to pay for `usd` at `usdPerZec`, as the mint converts
 * (`ceil(1e8 / price)` per dollar), with `QUOTE_MARGIN_BPS` on top.
 */
export const quoteZats = (usd: number, usdPerZec: number): number => {
  if (!(usdPerZec > 0) || !Number.isFinite(usdPerZec)) {
    throw new Error('ZNS: a quote needs a positive ZEC price.');
  }
  const exact = usd * Math.ceil(ZATS_PER_ZEC / usdPerZec);
  return Math.ceil((exact * (10_000 + QUOTE_MARGIN_BPS)) / 10_000);
};

/** Zatoshis as ZIP 321 writes ZEC: no trailing zeros, at most eight decimals. */
export const zecText = (zats: number): string => {
  if (!Number.isSafeInteger(zats) || zats < 0) {
    throw new Error('ZNS: an amount is whole zatoshis.');
  }
  const whole = Math.floor(zats / ZATS_PER_ZEC);
  const frac = zats % ZATS_PER_ZEC;
  return frac === 0
    ? `${whole}`
    : `${whole}.${frac.toString().padStart(8, '0').replace(/0+$/, '')}`;
};

/** The ZIP 321 request that pays `zats` to the treasury of `network` with `memo`, as `buildZip321Uri` writes it. */
export const treasuryUri = (
  network: ZnsNetwork,
  memo: string,
  zats: number,
): string =>
  `zcash:${ZNS_TREASURY[network]}?amount=${zecText(zats)}&memo=${Base64.encodeURI(memo)}`;

/** What Send makes of a payment: none to the treasury, a request it pays as given, or one it refuses. */
export type TreasuryPayment =
  | { kind: 'none' }
  | { kind: 'request'; request: ZnsRequest }
  | { kind: 'refused'; why: 'memo' | 'reply-address' | 'network' };

/**
 * Reads a Send form: a payment to a treasury needs the request memo exactly as
 * the request gave it, no reply address, and the treasury of the wallet's own network.
 */
export const treasuryPayment = (
  address: string,
  memo: string,
  uriMemo: string,
  includeReplyAddress: boolean,
  network: ZnsNetwork | undefined,
): TreasuryPayment => {
  // Bech32m allows an address in all capitals, as a QR code may carry it, so
  // the treasury is matched without regard to case.
  const to = address.trim().toLowerCase();
  const target = (Object.keys(ZNS_TREASURY) as ZnsNetwork[]).find(
    n => ZNS_TREASURY[n] === to,
  );
  if (!target) {
    return { kind: 'none' };
  }
  if (target !== network) {
    return { kind: 'refused', why: 'network' };
  }
  const request = memo === uriMemo ? parseRequestMemo(memo) : undefined;
  if (!request) {
    return { kind: 'refused', why: 'memo' };
  }
  if (includeReplyAddress) {
    return { kind: 'refused', why: 'reply-address' };
  }
  return { kind: 'request', request };
};

/** The indexer's `status` request. */
export const znsStatusRequest = (network: ZnsNetwork): LookupRequest => ({
  method: 'POST',
  url: ZNS_INDEXER[network],
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'status', params: {} }),
});

/** Whether the indexer serves the registry and treasury pinned for `network`. */
export type RegistryMatch = 'match' | 'mismatch' | 'unread';

/** Compares the indexer's `status` with the registry key and treasury pinned for `network`. */
export const parseZnsStatus = (
  network: ZnsNetwork,
  response: LookupResponse,
): RegistryMatch => {
  if (response.status !== 200) {
    return 'unread';
  }
  try {
    const result: unknown = JSON.parse(response.body)?.result;
    if (typeof result !== 'object' || result === null) {
      return 'unread';
    }
    const { viewing_key: key, treasury_address: treasury } = result as Record<
      string,
      unknown
    >;
    if (typeof key !== 'string') {
      return 'unread';
    }
    return key === ZNS_VIEWING_KEY[network] &&
      (treasury === undefined || treasury === ZNS_TREASURY[network])
      ? 'match'
      : 'mismatch';
  } catch {
    return 'unread';
  }
};

/** What a lookup found for a name about to be bought. */
export type Availability =
  | { kind: 'free' }
  | { kind: 'taken'; mine: boolean }
  | { kind: 'mismatch' }
  | { kind: 'failed'; reason: 'mixnet' | 'network' };

/** A lookup of one name: an address, nobody, or no answer. */
export type NameLookup =
  | { kind: 'address'; address: string }
  | { kind: 'not-found' }
  | { kind: 'failed'; reason: 'mixnet' | 'network' };

/**
 * Checks that the indexer serves the pinned registry, then whether `name` is
 * free. A registry that differs from the pinned one stops the purchase.
 */
export const checkAvailability = async (
  name: string,
  deps: {
    registry: () => Promise<RegistryMatch | 'mixnet' | 'network'>;
    resolve: (name: string) => Promise<NameLookup>;
    isMine: (address: string) => Promise<boolean>;
  },
): Promise<Availability> => {
  const registry = await deps.registry();
  if (registry === 'mismatch') {
    return { kind: 'mismatch' };
  }
  if (registry !== 'match') {
    return {
      kind: 'failed',
      reason: registry === 'mixnet' ? 'mixnet' : 'network',
    };
  }
  const found = await deps.resolve(name);
  if (found.kind === 'failed') {
    return found;
  }
  if (found.kind === 'not-found') {
    return { kind: 'free' };
  }
  return { kind: 'taken', mine: await deps.isMine(found.address) };
};

/** A request this wallet paid to the treasury, read from its history. */
export type SentRequest = {
  txid: string;
  request: ZnsRequest;
  confirmations: number;
  time: number;
};

/** The memo text of a value transfer. */
const memoOf = (vt: ValueTransferType): string => (vt.memos ?? []).join('');

/** The treasury requests among the wallet's sent transfers on `network`, newest first. */
export const sentRequests = (
  vts: ValueTransferType[],
  network: ZnsNetwork,
): SentRequest[] =>
  vts
    .filter(
      vt =>
        vt.kind === ValueTransferKindEnum.Sent &&
        vt.status !== RPCValueTransfersStatusEnum.failed &&
        vt.address === ZNS_TREASURY[network],
    )
    .flatMap(vt => {
      const request = parseRequestMemo(memoOf(vt));
      return request
        ? [
            {
              txid: vt.txid,
              request,
              confirmations: vt.confirmations,
              time: vt.time,
            },
          ]
        : [];
    })
    .sort((a, b) => b.time - a.time);

/** A challenge the mint sent to this wallet that no sent reply answers yet. */
export type OpenChallenge = { challenge: OtpChallenge; time: number };

/** The challenges received in the last `OTP_SECONDS` before `nowSec` that no reply in `sent` answers. */
export const openChallenges = (
  vts: ValueTransferType[],
  sent: SentRequest[],
  nowSec: number,
): OpenChallenge[] => {
  const answered = new Set(
    sent.flatMap(s =>
      s.request.action === 'otp' ? [otpMemo(s.request.challenge)] : [],
    ),
  );
  return vts
    .filter(
      vt =>
        vt.kind === ValueTransferKindEnum.Received &&
        nowSec - vt.time < OTP_SECONDS,
    )
    .flatMap(vt => {
      const challenge = parseOtpMemo(memoOf(vt));
      return challenge && !answered.has(otpMemo(challenge))
        ? [{ challenge, time: vt.time }]
        : [];
    });
};

/**
 * A name request the wallet saved before handing it to Send, so a crash or a
 * closed app between the save and the payment leaves a trace. It carries the
 * memo, and its hash to check the memo was not changed in storage.
 */
export type PendingClaim = {
  network: ZnsNetwork;
  name: string;
  /** The address the name will point at. */
  ua: string;
  /** The amount sent to the treasury, in zatoshis. */
  zats: number;
  memo: string;
  /** Hex SHA-256 of the memo. */
  memoHash: string;
  /** Milliseconds since the epoch when the request was saved. */
  createdAt: number;
};

/** Hex SHA-256 of a request memo. */
export const memoHashOf = (memo: string): string =>
  bytesToHex(sha256(utf8ToBytes(memo)));

/** The pending record for a claim memo, or undefined when the memo is no claim. */
export const pendingClaimOf = (
  network: ZnsNetwork,
  memo: string,
  zats: number,
  now: number,
): PendingClaim | undefined => {
  const request = parseRequestMemo(memo);
  return request && request.action === 'claim'
    ? {
        network,
        name: request.name,
        ua: request.ua,
        zats,
        memo,
        memoHash: memoHashOf(memo),
        createdAt: now,
      }
    : undefined;
};

/** Reads a stored pending record, undefined for anything malformed or tampered with. */
export const parsePendingClaim = (raw: unknown): PendingClaim | undefined => {
  if (typeof raw !== 'string' || !raw) {
    return undefined;
  }
  try {
    const v = JSON.parse(raw) as Partial<PendingClaim>;
    if (
      (v.network !== 'mainnet' && v.network !== 'testnet') ||
      typeof v.name !== 'string' ||
      typeof v.ua !== 'string' ||
      typeof v.zats !== 'number' ||
      typeof v.memo !== 'string' ||
      typeof v.memoHash !== 'string' ||
      typeof v.createdAt !== 'number' ||
      memoHashOf(v.memo) !== v.memoHash
    ) {
      return undefined;
    }
    const request = parseRequestMemo(v.memo);
    if (
      !request ||
      request.action !== 'claim' ||
      request.name !== v.name ||
      request.ua !== v.ua
    ) {
      return undefined;
    }
    return v as PendingClaim;
  } catch {
    return undefined;
  }
};

/**
 * Where a saved request stands against the wallet's history: `paid` when a
 * sent, not failed, claim of the same name for the same address is there,
 * `pending-not-sent` when none is, so the user can resume or cancel it.
 */
export type PendingClaimState = 'paid' | 'pending-not-sent';

export const reconcilePendingClaim = (
  pending: PendingClaim,
  sent: SentRequest[],
): PendingClaimState =>
  sent.some(
    s =>
      s.request.action === 'claim' &&
      s.request.name === pending.name &&
      s.request.ua === pending.ua,
  )
    ? 'paid'
    : 'pending-not-sent';

/**
 * The claim of `name` sent and not yet answered by the registry, or a request
 * for it saved before Send and not reconciled yet. Either blocks a second payment.
 */
export const unansweredClaim = (
  sent: SentRequest[],
  name: string,
  owner: NameLookup,
  stored?: PendingClaim,
): SentRequest | PendingClaim | undefined =>
  owner.kind === 'not-found' || owner.kind === 'failed'
    ? (sent.find(
        s => s.request.action === 'claim' && s.request.name === name,
      ) ?? (stored && stored.name === name ? stored : undefined))
    : undefined;

/** Where a claimed name stands after its payment. */
export type ClaimState = 'yours' | 'elsewhere' | 'waiting' | 'unread';

/** Reads the registry's answer for a claim of `ua`: the name is this wallet's only when it points at `ua`. */
export const claimState = (owner: NameLookup, ua: string): ClaimState =>
  owner.kind === 'failed'
    ? 'unread'
    : owner.kind === 'not-found'
      ? 'waiting'
      : owner.address === ua
        ? 'yours'
        : 'elsewhere';
