import type { WhyTopic } from './WhyNote';

/** A warning row of Send or the review. */
export type WarningKind =
  | 'lookalike'
  | 'pin-changed'
  | 'pin-reregistered'
  | 'pin-reregistered-moved'
  | 'pin-unread'
  | 'pin-unread-moved'
  | 'contact-changed'
  | 'fresh'
  | 'public'
  | 'unchecked'
  | 'nym-differs'
  | 'qr-mismatch'
  | 'qr-nobody'
  | 'qr-unreachable'
  | 'qr-unchecked'
  | 'qr-lookalike'
  | 'clipboard-swap';

/** The Why? text and, where the row holds the payment, the tick text of each warning. */
export const WARNING_KEYS: Record<
  WarningKind,
  { why: WhyTopic; tick?: string }
> = {
  lookalike: { why: 'lookalike' },
  'pin-changed': { why: 'changed', tick: 'send.zns-pin-ack' },
  'pin-reregistered': { why: 'reregistered', tick: 'send.zns-pin-ack-owner' },
  'pin-reregistered-moved': { why: 'reregistered', tick: 'send.zns-pin-ack' },
  'pin-unread': { why: 'unchecked', tick: 'send.zns-pin-ack-owner' },
  'pin-unread-moved': { why: 'unchecked', tick: 'send.zns-pin-ack' },
  'contact-changed': { why: 'contact-changed', tick: 'send.zns-pin-ack' },
  fresh: { why: 'fresh', tick: 'send.zns-pin-ack-owner' },
  public: { why: 'public' },
  unchecked: { why: 'unchecked' },
  'nym-differs': { why: 'nym-differs', tick: 'send.zns-nym-ack' },
  'qr-mismatch': { why: 'qr-mismatch', tick: 'send.qr-label-ack' },
  'qr-nobody': { why: 'qr-nobody', tick: 'send.qr-label-ack' },
  'qr-unreachable': { why: 'qr-unreachable', tick: 'send.qr-label-ack' },
  'qr-unchecked': { why: 'qr-unchecked', tick: 'send.qr-label-ack' },
  'qr-lookalike': { why: 'qr-lookalike', tick: 'send.qr-label-ack' },
  'clipboard-swap': { why: 'clipboard-swap', tick: 'send.clipboard-swap-ack' },
};
