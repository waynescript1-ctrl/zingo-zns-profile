import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOpenWalletId } from '@app/walletBackend/utils/walletStore';
import { queued } from './keyQueue';

/**
 * The day of the last payment to or check of each pinned ZNS name, one JSON
 * object of bare name to UTC day number per wallet id. They leave with the
 * wallet.
 */
export const ZNS_CHECKED_KEY_PREFIX = 'zns:checked:';

const NAME = /^[a-z0-9]{1,62}$/;

/** Days by bare ZNS name. */
export type ZnsCheckedDays = Record<string, number>;

/** The well-formed entries in a stored value. */
const daysIn = (raw: string | null): ZnsCheckedDays => {
  let stored: unknown;
  try {
    stored = JSON.parse(raw ?? '{}');
  } catch {
    return {};
  }
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) {
    return {};
  }
  const days: ZnsCheckedDays = {};
  for (const [name, day] of Object.entries(stored)) {
    if (
      NAME.test(name) &&
      typeof day === 'number' &&
      Number.isSafeInteger(day) &&
      day >= 0
    ) {
      days[name] = day;
    }
  }
  return days;
};

const update = async (
  change: (days: ZnsCheckedDays) => void,
): Promise<ZnsCheckedDays> => {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return {};
  }
  const key = ZNS_CHECKED_KEY_PREFIX + walletId;
  return queued(key, async () => {
    const days = daysIn(await AsyncStorage.getItem(key));
    change(days);
    if (Object.keys(days).length) {
      await AsyncStorage.setItem(key, JSON.stringify(days));
    } else {
      await AsyncStorage.removeItem(key);
    }
    return days;
  });
};

/** The check days of the loaded wallet. */
export async function readZnsCheckedDays(): Promise<ZnsCheckedDays> {
  const walletId = await readOpenWalletId();
  return walletId
    ? daysIn(await AsyncStorage.getItem(ZNS_CHECKED_KEY_PREFIX + walletId))
    : {};
}

/** Records `day` as the last check of the bare name `name` for the loaded wallet. */
export const markZnsChecked = (name: string, day: number) =>
  update(days => {
    if (NAME.test(name)) {
      days[name] = day;
    }
  });

/** Drops the check day of `name` for the loaded wallet. */
export const forgetZnsChecked = (name: string) =>
  update(days => {
    delete days[name];
  });
