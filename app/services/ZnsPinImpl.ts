import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOpenWalletId } from '@app/walletBackend/utils/walletStore';
import { pinFingerprint, type ZnsPins } from '@app/uris/znsPin';
import { queued } from './keyQueue';

/**
 * The ZNS pins of each wallet, one JSON object per wallet id in the app's
 * key-value store. They leave with the wallet.
 */
export const ZNS_PINS_KEY_PREFIX = 'zns:pins:';

const FINGERPRINT = /^[0-9a-f]{32}$/;

/** The well-formed pins in a stored value. */
const pinsIn = (raw: string | null): ZnsPins => {
  let stored: unknown;
  try {
    stored = JSON.parse(raw ?? '{}');
  } catch {
    return {};
  }
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) {
    return {};
  }
  const pins: ZnsPins = {};
  for (const [name, pin] of Object.entries(stored)) {
    if (typeof pin === 'string' && FINGERPRINT.test(pin)) {
      pins[name] = pin;
    }
  }
  return pins;
};

const update = async (change: (pins: ZnsPins) => void): Promise<ZnsPins> => {
  const walletId = await readOpenWalletId();
  if (!walletId) {
    return {};
  }
  const key = ZNS_PINS_KEY_PREFIX + walletId;
  return queued(key, async () => {
    const pins = pinsIn(await AsyncStorage.getItem(key));
    change(pins);
    if (Object.keys(pins).length) {
      await AsyncStorage.setItem(key, JSON.stringify(pins));
    } else {
      await AsyncStorage.removeItem(key);
    }
    return pins;
  });
};

/** The pins of the loaded wallet. */
export async function readZnsPins(): Promise<ZnsPins> {
  const walletId = await readOpenWalletId();
  return walletId
    ? pinsIn(await AsyncStorage.getItem(ZNS_PINS_KEY_PREFIX + walletId))
    : {};
}

/** Pins `address` under `name` for the loaded wallet. */
export const pinZnsAddress = (name: string, address: string) =>
  update(pins => {
    pins[name] = pinFingerprint(address);
  });

/** Drops the pin of `name` for the loaded wallet. */
export const forgetZnsPin = (name: string) =>
  update(pins => {
    delete pins[name];
  });
