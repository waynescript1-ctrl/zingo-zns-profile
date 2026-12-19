import React, { useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Button from '@ui/primitives/Button';
import Text from '@ui/primitives/Text';
import { space4, space8 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import { ChainNameEnum } from '@app/AppState';
import { networkMap } from '@app/uris/networkMap';

type Props = {
  chain: ChainNameEnum;
  serverUri: string;
};

/** Where each request of the app goes, opened in place from Privacy & Security. */
const NetworkMap = ({ chain, serverUri }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  const [open, setOpen] = useState(false);
  return (
    <View testID="settings.netmap" style={styles.box}>
      <Text variant="bodyStrong">{t('settings.netmap-title')}</Text>
      <View style={styles.button}>
        <Button
          testID="settings.netmap-toggle"
          variant="text"
          size="small"
          inline
          title={t(open ? 'settings.netmap-hide' : 'settings.netmap-show')}
          onPress={() => setOpen(!open)}
        />
      </View>
      {open && (
        <View testID="settings.netmap-list" style={styles.list}>
          <Text variant="caption" tone="muted">
            {t('settings.netmap-note')}
          </Text>
          {networkMap(chain, serverUri).map(row => (
            <View
              key={row.id}
              testID={`settings.netmap.${row.id}`}
              style={styles.row}
            >
              <Text variant="bodySmall" style={styles.strong}>
                {t(`settings.netmap-${row.id}-title`)}
              </Text>
              {row.hosts.length > 0 && (
                <Text
                  testID={`settings.netmap.${row.id}.hosts`}
                  variant="address"
                  tone="muted"
                >
                  {row.hosts.join('\n')}
                </Text>
              )}
              <Text variant="caption">
                {t(`settings.netmap-${row.id}-when`)}
              </Text>
              <Text variant="caption">
                {t(`settings.netmap-${row.id}-learns`)}
              </Text>
              <Text
                testID={`settings.netmap.${row.id}.nym`}
                variant="caption"
                tone="accent"
              >
                {t(`settings.netmap-nym-${row.nym}`)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { gap: space4 },
  button: { alignItems: 'flex-start' },
  list: { gap: space8, marginTop: space4 },
  row: { gap: 2 },
  strong: { fontWeight: '600' },
});

export default NetworkMap;
