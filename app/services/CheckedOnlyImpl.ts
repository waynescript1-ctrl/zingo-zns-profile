import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOpenWalletId } from '@app/walletBackend/utils/walletStore';

/**
 * Whether Send pays only checked recipients, per wallet id: "1" when on,
 * no key when off. It leaves with the wallet.
 */
export const CHECKED_ONLY_KEY_PREFIX = 'send:checked-only:';

const listeners = new Set<(on: boolean) => void>();

/** Whether the loaded wallet pays only checked recipients. Off when unread. */
export async function readCheckedOnly(): Promise<boolean> {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return false;
  }
  return (
    (await AsyncStorage.getItem(CHECKED_ONLY_KEY_PREFIX + walletId)) === '1'
  );
}

/** Turns paying only checked recipients on or off for the loaded wallet and tells open screens. */
export async function setCheckedOnly(on: boolean): Promise<void> {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return;
  }
  if (on) {
    await AsyncStorage.setItem(CHECKED_ONLY_KEY_PREFIX + walletId, '1');
  } else {
    await AsyncStorage.removeItem(CHECKED_ONLY_KEY_PREFIX + walletId);
  }
  listeners.forEach(listener => listener(on));
}

/** Calls `listener` whenever the setting changes; returns the unsubscribe. */
export const onCheckedOnlyChange = (
  listener: (on: boolean) => void,
): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
