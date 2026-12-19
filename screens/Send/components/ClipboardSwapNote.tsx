import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Checkbox from '@ui/primitives/Checkbox';
import Text from '@ui/primitives/Text';
import { VerifyXIcon } from '@ui/primitives/Icons/VerifyXIcon';
import { iconSizeSm, space8, space12, useTheme } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import WhyNote from './WhyNote';
import { WARNING_KEYS } from './warningKeys';

type Props = {
  acknowledged: boolean;
  onAcknowledge: (acknowledged: boolean) => void;
};

const KEYS = WARNING_KEYS['clipboard-swap'];

/** The red row for a pasted address that is not the one this app copied a moment ago. */
const ClipboardSwapNote = ({ acknowledged, onAcknowledge }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const { colors } = useTheme();
  const t = (key: string) => translate(key) as string;
  return (
    <View testID="send.clipboard-swap" style={styles.box}>
      <View accessible accessibilityRole="alert" style={styles.line}>
        <VerifyXIcon size={iconSizeSm} color={colors.fgDanger} />
        <Text variant="bodySmall" tone="danger" style={styles.text}>
          {t('send.clipboard-swap')}
        </Text>
      </View>
      <WhyNote topic={KEYS.why} />
      <Checkbox
        testID="send.clipboard-swap-ack"
        label={t(KEYS.tick ?? '')}
        checked={acknowledged}
        onChange={onAcknowledge}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  box: { marginTop: space12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space8 },
  text: { flexShrink: 1 },
});

export default ClipboardSwapNote;
