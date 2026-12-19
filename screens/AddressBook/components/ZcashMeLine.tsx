import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { iconSizeSm, space4, space8, useTheme } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import Button from '@ui/primitives/Button';
import Text from '@ui/primitives/Text';
import { VerifyCheckIcon } from '@ui/primitives/Icons/VerifyCheckIcon';
import { VerifyXIcon } from '@ui/primitives/Icons/VerifyXIcon';
import type { ContactZcashMe } from '@app/uris/contactZcashMe';
import { ROW_TEXT_INSET } from './AddressRowHead';

type Known = Exclude<ContactZcashMe, { kind: 'no-name' }>;

type Props = {
  testID: string;
  status: Known;
  /** Offers Check now; absent while the Zcash.me switch is off. */
  onCheck?: () => void;
  busy: boolean;
};

/** A mixnet failure reads as it does in the Send review. */
const keyOf = (status: Known) =>
  status.when === 'payment'
    ? `history.zcashme-${status.kind}`
    : status.kind === 'mixnet'
      ? 'send.zcashme-mixnet'
      : `addressbook.zcashme-${status.kind}`;

/** The last known Zcash.me outcome for a contact's ZNS name, with Check now. */
const ZcashMeLine = ({ testID, status, onCheck, busy }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const { colors } = useTheme();
  const t = (key: string) => translate(key) as string;
  const tone =
    status.kind === 'verified'
      ? 'accent'
      : status.kind === 'other-address'
        ? 'warning'
        : 'muted';

  return (
    <View style={styles.line}>
      <View style={styles.outcome}>
        {status.kind === 'verified' && (
          <VerifyCheckIcon size={iconSizeSm} color={colors.fgAccent} />
        )}
        {status.kind === 'other-address' && (
          <VerifyXIcon size={iconSizeSm} color={colors.fgWarning} />
        )}
        <Text
          testID={testID}
          accessibilityRole="text"
          variant="caption"
          tone={tone}
          style={styles.text}
        >
          {t(keyOf(status)).replace('{name}', status.username)}
        </Text>
      </View>
      {onCheck && (
        <Button
          testID={`${testID}-check`}
          variant="text"
          size="small"
          inline
          title={t('addressbook.zcashme-check')}
          accessibilityLabel={`${t('addressbook.zcashme-check')}, @${status.username}`}
          busy={busy}
          onPress={onCheck}
          style={styles.check}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space8,
    marginTop: -space8,
    paddingLeft: ROW_TEXT_INSET,
    paddingRight: space4,
    paddingBottom: space8,
  },
  outcome: { flex: 1, flexDirection: 'row', gap: space4 },
  text: { flexShrink: 1 },
  check: { paddingHorizontal: space8 },
});

export default ZcashMeLine;
