import React, { useContext } from 'react';
import WhyNote from '@screens/Send/components/WhyNote';
import { WARNING_KEYS } from '@screens/Send/components/warningKeys';
import { StyleSheet, View } from 'react-native';
import Text from '@ui/primitives/Text';
import Banner from '@ui/widgets/Banner';
import Checkbox from '@ui/primitives/Checkbox';
import { space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import type { ZnsFreshCheck } from '@app/uris/znsAge';

type Props = {
  check: ZnsFreshCheck;
  alias: string;
  /** Shows the tick box of a fresh look-alike name. */
  withAck: boolean;
  acknowledged: boolean;
  onAcknowledge: (acknowledged: boolean) => void;
};

/** The caution for a ZNS name registered in the last day, with a tick box when it also reads like a known name, or a plain line when its age is unknown. */
const ZnsFreshNote = ({
  check,
  alias,
  withAck,
  acknowledged,
  onAcknowledge,
}: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (check.kind === 'none') {
    return undefined;
  }
  if (check.kind === 'age-unknown') {
    return (
      <Text
        testID="send.confirm.zns-age-unknown"
        variant="caption"
        tone="muted"
        style={styles.unknown}
      >
        {t('send.zns-age-unknown')}
      </Text>
    );
  }
  const name = alias || check.name;
  const lookalike = check.kind === 'fresh-lookalike';
  const title = t('send.zns-fresh-title').replace('{name}', name);
  const body = lookalike
    ? t('send.zns-fresh-lookalike')
        .replace('{name}', name)
        .replaceAll('{known}', check.known)
    : t('send.zns-fresh');
  return (
    <View
      testID={
        lookalike
          ? 'send.confirm.zns-fresh-lookalike'
          : 'send.confirm.zns-fresh'
      }
      style={{ marginTop: space16 }}
    >
      <View
        accessible
        accessibilityRole={lookalike ? 'alert' : 'text'}
        accessibilityLabel={`${title}. ${body}`}
      >
        <Banner tone="warning" title={title}>
          {body}
        </Banner>
      </View>
      <WhyNote topic={WARNING_KEYS.fresh.why} />
      {lookalike && withAck && (
        <Checkbox
          testID="send.confirm.zns-fresh-ack"
          label={t(WARNING_KEYS.fresh.tick ?? '')}
          checked={acknowledged}
          onChange={onAcknowledge}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  unknown: { marginTop: space16, textAlign: 'center' },
});

export default ZnsFreshNote;
