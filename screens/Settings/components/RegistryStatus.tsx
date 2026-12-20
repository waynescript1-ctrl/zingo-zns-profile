import React, {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Text from '@ui/primitives/Text';
import Button from '@ui/primitives/Button';
import { ContextAppLoaded } from '@app/context';
import { ChainNameEnum } from '@app/AppState';
import { routeFor } from '@app/uris/lookupTransport';
import { networkOf } from '@app/uris/resolveZnsName';
import { minutesSince } from '@app/uris/znsAge';
import { useNowMs } from '@app/hooks/useNowMs';
import {
  REGISTRY_MAX_PAGES,
  REGISTRY_PAGE,
  REGISTRY_TTL_MS,
  loadRegistry,
  registryStatus,
  registryVersion,
  subscribeRegistry,
} from '@app/uris/znsRegistry';

type Props = { chain: ChainNameEnum; testID: string };

const fill = (text: string, values: Record<string, string>) =>
  Object.entries(values).reduce(
    (out, [key, value]) => out.split(`{${key}}`).join(value),
    text,
  );

/**
 * The state of the registry in memory: its count and SHA-256, or why there is
 * none, and a Refresh button that downloads it again on the lookup route. A
 * refresh that fails leaves no registry, so lookups stay closed until one works.
 */
const RegistryStatus = ({ chain, testID }: Props) => {
  // The status is read from the module store on every render; the version
  // below only triggers the render, so the compiler must not cache the read.
  'use no memo';
  const { translate, privateLookups } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  useSyncExternalStore(subscribeRegistry, registryVersion);
  useNowMs();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const network = networkOf(chain);
  if (!network) {
    return null;
  }
  const route = routeFor(privateLookups);
  const status = registryStatus(network, route);
  const refresh = async () => {
    setBusy(true);
    await loadRegistry(network, route, { force: true });
    if (mounted.current) {
      setBusy(false);
    }
  };
  return (
    <>
      <Line status={status} testID={testID} t={t} />
      <Button
        testID={`${testID}.refresh`}
        variant="text"
        size="small"
        disabled={busy}
        title={t(
          busy
            ? 'settings.local-registry-refreshing'
            : 'settings.local-registry-refresh',
        )}
        onPress={() => {
          refresh();
        }}
      />
    </>
  );
};

type LineProps = {
  status: ReturnType<typeof registryStatus>;
  testID: string;
  t: (key: string) => string;
};

/** The registry line itself: count, age and expiry, the failure, or none yet. */
const Line = ({ status, testID, t }: LineProps) => {
  if (status.kind === 'loaded') {
    const age = minutesSince(status.at, Date.now());
    return (
      <>
        <Text testID={testID} variant="caption" tone="muted">
          {fill(t('settings.local-registry-loaded'), {
            count: String(status.count),
            sha: status.sha256.slice(0, 16),
            via: t(
              status.route === 'nym'
                ? 'settings.local-registry-via-nym'
                : 'settings.local-registry-via-direct',
            ),
          })}
        </Text>
        <Text testID={`${testID}.age`} variant="caption" tone="muted">
          {age === undefined
            ? t('settings.local-registry-age-now')
            : fill(t('settings.local-registry-age'), { n: String(age) })}
        </Text>
        {Date.now() - status.at >= REGISTRY_TTL_MS && (
          <Text testID={`${testID}.expired`} variant="caption" tone="muted">
            {t('settings.local-registry-expired')}
          </Text>
        )}
      </>
    );
  }
  if (status.kind === 'failed') {
    return (
      <Text testID={testID} variant="caption" tone="danger">
        {status.reason === 'too-large'
          ? fill(t('settings.local-registry-too-large'), {
              max: String(REGISTRY_PAGE * REGISTRY_MAX_PAGES),
            })
          : t('settings.local-registry-failed')}
      </Text>
    );
  }
  return (
    <Text testID={testID} variant="caption" tone="muted">
      {t('settings.local-registry-none')}
    </Text>
  );
};

export default RegistryStatus;
