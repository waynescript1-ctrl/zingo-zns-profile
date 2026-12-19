import React, { useContext } from 'react';
import WhyNote from '@screens/Send/components/WhyNote';
import { WARNING_KEYS } from '@screens/Send/components/warningKeys';
import { StyleSheet } from 'react-native';
import Text from '@ui/primitives/Text';
import { space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';

type Props = {
  alias: string;
  /** The name points at a transparent address. */
  publicAddress: boolean;
  /** Minutes since the cached name answer arrived, at least one. */
  checkedMinutes?: number;
};

/** Muted lines about a paid name: payments to it are public, and how old its cached answer is. */
const NameFacts = ({ alias, publicAddress, checkedMinutes }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (!alias) {
    return undefined;
  }
  return (
    <>
      {publicAddress && (
        <Text
          testID="send.confirm.zns-public"
          variant="caption"
          tone="muted"
          style={styles.line}
        >
          {t('send.zns-public').replace('{name}', alias)}
        </Text>
      )}
      {publicAddress && <WhyNote topic={WARNING_KEYS.public.why} center />}
      {checkedMinutes !== undefined && (
        <Text
          testID="send.confirm.name-age"
          variant="caption"
          tone="muted"
          style={styles.line}
        >
          {t('send.name-age')
            .replace('{name}', alias)
            .replace('{n}', String(checkedMinutes))}
        </Text>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  line: { marginTop: space16, textAlign: 'center' },
});

export default NameFacts;
