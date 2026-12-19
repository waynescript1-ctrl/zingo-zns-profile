// When a pinned ZNS name of a contact is due another look. The wallet keeps
// only the day of the last check, so the store says no more than which day
// the user last paid or checked a name.

/** A pinned name is due another check once its last check is older than this. */
export const RECHECK_AFTER_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day number, counted in UTC days since 1970, of `ms`. */
export const dayOf = (ms: number): number => Math.floor(ms / DAY_MS);

/**
 * Whether a pinned name whose last check fell on `checkedDay` is due another
 * check on `today`. A name never checked since this record began is due.
 */
export const recheckDue = (
  checkedDay: number | undefined,
  today: number,
): boolean =>
  checkedDay === undefined || today - checkedDay > RECHECK_AFTER_DAYS;
