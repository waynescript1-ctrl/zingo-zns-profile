import type { ValueTransferType } from '@app/AppState';
import { RPCValueTransfersStatusEnum } from '@app/walletBackend/enums/RPCValueTransfersStatusEnum';
import { parseAq1Memo } from '@app/utils/aq1Memo';
import { aq1BadgeOf } from './historyRowText';

const ZATS_PER_ZEC = 100_000_000;

/** The campaign lines the summary shows before "N more". */
export const CAMPAIGN_LINES = 5;

export type Tally = { count: number; zats: number };

/** One campaign's donations: those this wallet received and those it sent. */
export type CampaignTotal = { slug: string; received: Tally; yours: Tally };

/** True when the AQ1 tag of `vt` names the campaign `slug`. */
export const inCampaign = (vt: ValueTransferType, slug: string): boolean => {
  const tag = aq1BadgeOf(vt);
  return tag.kind !== 'none' && tag.slug === slug;
};

type Side = 'received' | 'yours' | 'none';

/** The sides already read, by transfer: the block is counted again on every keystroke. */
const sideOfTransfer = new WeakMap<ValueTransferType, Side>();

/** The side a donation counts on, from the tag of its first fund memo. */
const sideOf = (vt: ValueTransferType): Side => {
  const known = sideOfTransfer.get(vt);
  if (known) {
    return known;
  }
  const side = readSide(vt);
  sideOfTransfer.set(vt, side);
  return side;
};

const readSide = (vt: ValueTransferType): Side => {
  const tag = aq1BadgeOf(vt);
  const donates = (vt.memos ?? []).some(
    memo => parseAq1Memo(memo).kind === 'donation',
  );
  if (!donates || vt.status === RPCValueTransfersStatusEnum.failed) {
    return 'none';
  }
  if (tag.kind === 'donation' || tag.kind === 'vote') {
    return 'received';
  }
  return tag.kind === 'own-donation' || tag.kind === 'own-vote'
    ? 'yours'
    : 'none';
};

/**
 * The donations of each campaign, counted once per transfer under the
 * campaign of its first fund memo, largest received first.
 */
export function campaignTotals(
  transfers: ReadonlyArray<ValueTransferType>,
): CampaignTotal[] {
  const bySlug = new Map<string, CampaignTotal>();
  for (const vt of transfers) {
    const side = sideOf(vt);
    const tag = aq1BadgeOf(vt);
    if (side === 'none' || tag.kind === 'none') {
      continue;
    }
    const entry = bySlug.get(tag.slug) ?? {
      slug: tag.slug,
      received: { count: 0, zats: 0 },
      yours: { count: 0, zats: 0 },
    };
    entry[side] = {
      count: entry[side].count + 1,
      zats: entry[side].zats + Math.round(vt.amount * ZATS_PER_ZEC),
    };
    bySlug.set(tag.slug, entry);
  }
  return [...bySlug.values()].sort(
    (a, b) =>
      b.received.zats - a.received.zats ||
      b.yours.zats - a.yours.zats ||
      (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0),
  );
}

/** The first campaigns the summary shows, and how many it leaves out. */
export const campaignLines = (totals: ReadonlyArray<CampaignTotal>) => ({
  lines: totals.slice(0, CAMPAIGN_LINES),
  more: Math.max(totals.length - CAMPAIGN_LINES, 0),
});

/** A tally's ZEC as a number, for the app's amount format. */
export const zecOf = (tally: Tally): number => tally.zats / ZATS_PER_ZEC;
