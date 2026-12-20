import React, { useContext } from 'react';
import { visibleForm } from '@app/uris/memoNames';
import { StyleSheet, View } from 'react-native';
import Banner from '@ui/widgets/Banner';
import Button from '@ui/primitives/Button';
import Checkbox from '@ui/primitives/Checkbox';
import Text from '@ui/primitives/Text';
import { VerifyCheckIcon } from '@ui/primitives/Icons/VerifyCheckIcon';
import { VerifyXIcon } from '@ui/primitives/Icons/VerifyXIcon';
import { iconSizeSm, space8, space12, useTheme } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import { qrLabelNeedsTick, type QrLabelCheck } from '@app/uris/qrLabel';
import { lookalikeMessage, lookalikeReason } from '@app/uris/lookalikeReason';
import WhyNote from './WhyNote';
import { WARNING_KEYS } from './warningKeys';

type Props = {
  check: QrLabelCheck;
  onCheck: () => void;
  acknowledged: boolean;
  onAcknowledge: (acknowledged: boolean) => void;
};

/** What Send found about the ZNS name a scanned or pasted request calls itself. */
const QrLabelNote = ({
  check,
  onCheck,
  acknowledged,
  onAcknowledge,
}: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const { colors } = useTheme();
  const t = (key: string) => translate(key) as string;
  if (check.kind === 'none') {
    return undefined;
  }
  // Hidden characters of a look-alike label are written as code points, so
  // a direction override cannot turn the rest of the row around.
  const name =
    check.kind === 'lookalike' ? visibleForm(check.label) : check.alias;
  const keys =
    check.kind === 'match' || check.kind === 'checking'
      ? undefined
      : WARNING_KEYS[`qr-${check.kind}`];
  const why = keys && <WhyNote topic={keys.why} name={name} />;
  const tick = qrLabelNeedsTick(check) && keys?.tick && (
    <Checkbox
      testID="send.qr-label-ack"
      label={t(keys.tick)}
      checked={acknowledged}
      onChange={onAcknowledge}
    />
  );
  if (check.kind === 'match' || check.kind === 'checking') {
    return (
      <View
        testID={`send.qr-label-${check.kind}`}
        style={[styles.box, styles.line]}
      >
        {check.kind === 'match' && (
          <VerifyCheckIcon size={iconSizeSm} color={colors.fgAccent} />
        )}
        <Text variant="bodySmall" tone="muted" style={styles.text}>
          {t(`send.qr-label-${check.kind}`).replace('{name}', name)}
        </Text>
      </View>
    );
  }
  if (
    check.kind === 'mismatch' ||
    check.kind === 'nobody' ||
    check.kind === 'lookalike'
  ) {
    return (
      <View testID={`send.qr-label-${check.kind}`} style={styles.box}>
        <View accessible accessibilityRole="alert" style={styles.line}>
          <VerifyXIcon size={iconSizeSm} color={colors.fgDanger} />
          <Text variant="bodySmall" tone="danger" style={styles.text}>
            {t(`send.qr-label-${check.kind}`).replace('{name}', name)}
            {check.kind === 'lookalike' && lookalikeReason(check.label)
              ? ` ${lookalikeMessage(lookalikeReason(check.label)!, t)}`
              : ''}
          </Text>
        </View>
        {why}
        {tick}
      </View>
    );
  }
  return (
    <View testID={`send.qr-label-${check.kind}`} style={styles.box}>
      <Banner tone="warning" title={t(`send.qr-label-${check.kind}-title`)}>
        {t(`send.qr-label-${check.kind}`).replace('{name}', name)}
      </Banner>
      {why}
      {(check.kind === 'unchecked' || check.kind === 'unreachable') && (
        <View style={styles.button}>
          <Button
            testID="send.qr-label-check"
            variant="text"
            size="small"
            inline
            title={t('send.qr-label-check').replace('{name}', name)}
            onPress={onCheck}
          />
        </View>
      )}
      {tick}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { marginTop: space12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space8 },
  text: { flexShrink: 1 },
  button: { alignItems: 'flex-start', marginTop: space8 },
});

export default QrLabelNote;
