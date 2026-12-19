import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseKept, type LookupSettings } from '@app/uris/publicWifi';

/** The two setting values Public Wi-Fi mode replaced, two booleans and nothing else. */
export const PUBLIC_WIFI_KEY = 'settings:public-wifi-kept';

/** The values kept when Public Wi-Fi mode was turned on, undefined when none or unreadable. */
export const readPublicWifiKept = async (): Promise<
  LookupSettings | undefined
> => {
  try {
    return parseKept(await AsyncStorage.getItem(PUBLIC_WIFI_KEY));
  } catch {
    return undefined;
  }
};

/** Keeps `kept`, or forgets the kept values when it is undefined. */
export const writePublicWifiKept = async (
  kept: LookupSettings | undefined,
): Promise<void> => {
  if (kept) {
    await AsyncStorage.setItem(PUBLIC_WIFI_KEY, JSON.stringify(kept));
  } else {
    await AsyncStorage.removeItem(PUBLIC_WIFI_KEY);
  }
};
