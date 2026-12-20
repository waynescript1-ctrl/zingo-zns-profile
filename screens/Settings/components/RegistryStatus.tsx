import React, { useContext, useSyncExternalStore } from 'react';
import Text from '@ui/primitives/Text';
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

/** The state of the registry in memory: its count and SHA-256, or why there is none. */
const RegistryStatus = ({ chain, testID }: Props) => {
  const { translate, privateLookups } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  useSyncExternalStore(subscribeRegistry, registryVersion);
  useNowMs();
  const network = networkOf(chain);
  if (!network) {
    return null;
  }
  const status = registryStatus(network, routeFor(privateLookups));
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
