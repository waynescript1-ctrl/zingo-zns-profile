import AsyncStorage from '@react-native-async-storage/async-storage';
import { readOpenWalletId } from '@app/walletBackend/utils/walletStore';
import { pinOf, type ZnsPin, type ZnsPins } from '@app/uris/znsPin';
import type { ZnsRegistration } from '@app/uris/znsRpc';
import { queued } from './keyQueue';

/**
 * The ZNS pins of each wallet, one JSON object per wallet id in the app's
 * key-value store. They leave with the wallet.
 */
export const ZNS_PINS_KEY_PREFIX = 'zns:pins:';

const FINGERPRINT = /^[0-9a-f]{32}$/;
const TXID = /^[0-9a-f]{64}$/;

/** The registration in a stored pin, when it is well formed. */
const registrationIn = (raw: unknown): ZnsRegistration | undefined => {
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }
  const { txid, height } = raw as Record<string, unknown>;
  return typeof txid === 'string' &&
    TXID.test(txid) &&
    typeof height === 'number' &&
    Number.isSafeInteger(height) &&
    height >= 0
    ? { txid, height }
    : undefined;
};

/**
 * One stored pin. A bare fingerprint string is the form written before
 * registrations were kept, and reads as a pin without one.
 */
const pinIn = (raw: unknown): ZnsPin | undefined => {
  if (typeof raw === 'string') {
    return FINGERPRINT.test(raw) ? { fingerprint: raw } : undefined;
  }
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }
  const { fingerprint, registration } = raw as Record<string, unknown>;
  if (typeof fingerprint !== 'string' || !FINGERPRINT.test(fingerprint)) {
    return undefined;
  }
  const kept = registrationIn(registration);
  return kept ? { fingerprint, registration: kept } : { fingerprint };
};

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
  for (const [name, entry] of Object.entries(stored)) {
    const pin = pinIn(entry);
    if (pin) {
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

/**
 * Pins `address` and `registration` under `name` for the loaded wallet. A
 * payment without a known registration keeps the one pinned before.
 */
export const pinZnsAddress = (
  name: string,
  address: string,
  registration?: ZnsRegistration,
) =>
  update(pins => {
    const previous = Object.prototype.hasOwnProperty.call(pins, name)
      ? pins[name].registration
      : undefined;
    pins[name] = pinOf(address, registration ?? previous);
  });

/** Drops the pin of `name` for the loaded wallet. */
export const forgetZnsPin = (name: string) =>
  update(pins => {
    delete pins[name];
  });
