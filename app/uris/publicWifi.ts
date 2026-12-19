// Public Wi-Fi mode sets two existing settings at once: private lookups on
// and the Zcash.me check off. It keeps the values it replaced, so turning it
// off puts them back. It reads as on only while it holds them.

/** The two settings Public Wi-Fi mode changes. */
export type LookupSettings = { privateLookups: boolean; zcashMeCheck: boolean };

/** What Public Wi-Fi mode sets. */
export const PUBLIC_WIFI: LookupSettings = {
  privateLookups: true,
  zcashMeCheck: false,
};

/** Whether `settings` are what Public Wi-Fi mode sets. */
export const isPublicWifi = (settings: LookupSettings): boolean =>
  settings.privateLookups === PUBLIC_WIFI.privateLookups &&
  settings.zcashMeCheck === PUBLIC_WIFI.zcashMeCheck;

/** Reads kept values, undefined for anything that is not two booleans. */
export const parseKept = (raw: string | null): LookupSettings | undefined => {
  if (!raw) {
    return undefined;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'privateLookups' in value &&
      'zcashMeCheck' in value &&
      typeof value.privateLookups === 'boolean' &&
      typeof value.zcashMeCheck === 'boolean'
    ) {
      return {
        privateLookups: value.privateLookups,
        zcashMeCheck: value.zcashMeCheck,
      };
    }
  } catch {
    return undefined;
  }
  return undefined;
};
