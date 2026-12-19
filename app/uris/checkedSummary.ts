import type { LookupRoute } from './lookupTransport';
import type { QrLabelCheck } from './qrLabel';
import type { ZnsCheck } from './recheckZnsContact';
import type { ZnsPinCheck } from './znsPin';
import { minutesSince } from './znsAge';
import { visibleForm } from './memoNames';

/** The label check of the request behind a payment, as Send last saw it. */
export type ReviewLabel = {
  check: QrLabelCheck;
  /** The route the label lookup took, absent when it never ran. */
  route?: LookupRoute;
  /** When the name service answered the label lookup, absent without an answer. */
  at?: number;
};

/** What the review checked about the name of a payment, as facts with no prose. */
export type CheckedSummary = {
  name: string;
  source: 'typed' | 'contact' | 'request';
  route: LookupRoute | 'not-asked';
  answer: { kind: 'none' } | { kind: 'fresh' } | { kind: 'minutes'; n: number };
  /** The address saved at the last payment to the name, for a name only. */
  pin?: 'first' | 'same' | 'changed' | 'reregistered' | 'unread' | 'forgotten';
  /** Set when the name has a registration the wallet could not date. */
  age?: 'unknown';
  /** The label check, for a request label only. */
  label?:
    'match' | 'mismatch' | 'nobody' | 'unreachable' | 'unchecked' | 'lookalike';
};

type Input = {
  /** The ZNS name the payment was resolved from, empty without one. */
  alias: string;
  /** A saved contact holds this name. */
  contactName: boolean;
  znsCheck: ZnsCheck;
  /** The route of the name lookup behind the review. */
  nameRoute?: LookupRoute;
  /** When the cached name answer behind the review arrived. */
  nameAt?: number;
  znsPin: ZnsPinCheck;
  pinForgotten: boolean;
  label?: ReviewLabel;
  /** The registration of the name came with no usable chain tip. */
  ageUnknown?: boolean;
  now: number;
};

const answerOf = (
  answered: boolean,
  at: number | undefined,
  now: number,
): CheckedSummary['answer'] => {
  if (!answered) {
    return { kind: 'none' };
  }
  const n = minutesSince(at, now);
  return n === undefined ? { kind: 'fresh' } : { kind: 'minutes', n };
};

/** The summary of what was checked, or undefined when no name and no request label were involved. */
export const checkedSummary = (input: Input): CheckedSummary | undefined => {
  const { alias, znsCheck, nameRoute, znsPin, label, now } = input;
  if (alias) {
    const answered =
      nameRoute !== undefined &&
      znsCheck.kind !== 'unchecked' &&
      znsCheck.kind !== 'gone';
    return {
      name: alias,
      source: input.contactName ? 'contact' : 'typed',
      route: nameRoute ?? 'not-asked',
      answer: answerOf(answered, input.nameAt, now),
      pin: input.pinForgotten
        ? 'forgotten'
        : znsPin.kind === 'unpinned'
          ? 'first'
          : znsPin.kind,
      ...(input.ageUnknown ? { age: 'unknown' } : {}),
    };
  }
  if (!label || label.check.kind === 'none') {
    return undefined;
  }
  const { check } = label;
  const result = check.kind === 'checking' ? 'unchecked' : check.kind;
  const answered =
    result === 'match' || result === 'mismatch' || result === 'nobody';
  return {
    name: check.kind === 'lookalike' ? visibleForm(check.label) : check.alias,
    source: 'request',
    route: result === 'lookalike' ? 'not-asked' : (label.route ?? 'not-asked'),
    answer: answerOf(answered, label.at, now),
    label: result,
  };
};
