import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOpenWalletId } from '@app/walletBackend/utils/walletStore';
import {
  parsePendingClaim,
  type PendingClaim,
} from '@app/uris/znsRegister';

/**
 * The ZNS name request saved before Send opens with it, one per wallet, in the
 * app's key-value store under the wallet's id like the Receive pin. It stays
 * until the wallet's history shows the payment or the user cancels it.
 */
export const ZNS_PENDING_KEY_PREFIX = 'zns:pending-claim:';

const keyFor = (walletId: string) => ZNS_PENDING_KEY_PREFIX + walletId;

/** The open wallet's id, or `none` when the backend names no wallet, so the save still happens. */
const walletId = async (): Promise<string> => {
  try {
    return (await readOpenWalletId()) || 'none';
  } catch {
    return 'none';
  }
};

/** The saved request of the loaded wallet, undefined when none or unreadable. */
export async function readPendingClaim(): Promise<PendingClaim | undefined> {
  const id = await walletId();
  try {
    return parsePendingClaim(await AsyncStorage.getItem(keyFor(id)));
  } catch {
    return undefined;
  }
}

/** Saves `pending` for the loaded wallet; resolves false when it could not be saved. */
export async function writePendingClaim(
  pending: PendingClaim,
): Promise<boolean> {
  const id = await walletId();
  try {
    await AsyncStorage.setItem(keyFor(id), JSON.stringify(pending));
    return true;
  } catch {
    return false;
  }
}

/** Forgets the saved request of the loaded wallet. */
export async function clearPendingClaim(): Promise<void> {
  const id = await walletId();
  try {
    await AsyncStorage.removeItem(keyFor(id));
  } catch {
    // Nothing saved is nothing to forget.
  }
}
