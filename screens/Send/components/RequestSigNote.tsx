import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Text from '@ui/primitives/Text';
import { VerifyCheckIcon } from '@ui/primitives/Icons/VerifyCheckIcon';
import { VerifyXIcon } from '@ui/primitives/Icons/VerifyXIcon';
import { iconSizeSm, space8, space12, useTheme } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import type { RequestSigChip } from '@app/uris/signedRequest';

type Props = { chip: RequestSigChip };

/** Who signed a scanned or pasted request, as Send found it. */
const RequestSigNote = ({ chip }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const { colors } = useTheme();
  if (chip.kind === 'none') {
    return undefined;
  }
  const text = (translate(`send.request-sig-${chip.kind}`) as string).replace(
    '{name}',
    'alias' in chip ? chip.alias : '',
  );
  const bad = chip.kind === 'mismatch';
  return (
    <View
      testID={`send.request-sig-${chip.kind}`}
      accessible
      accessibilityRole={bad ? 'alert' : undefined}
      style={styles.line}
    >
      {chip.kind === 'signed' && (
        <VerifyCheckIcon size={iconSizeSm} color={colors.fgAccent} />
      )}
      {bad && <VerifyXIcon size={iconSizeSm} color={colors.fgDanger} />}
      <Text
        variant="bodySmall"
        tone={bad ? 'danger' : 'muted'}
        style={styles.text}
      >
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space8,
    marginTop: space12,
  },
  text: { flexShrink: 1 },
});

export default RequestSigNote;
