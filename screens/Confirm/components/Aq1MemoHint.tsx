import React, { useContext } from 'react';
import { StyleSheet } from 'react-native';
import Text from '@ui/primitives/Text';
import { space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import type { Aq1Hint } from '@app/utils/aq1Memo';

type Props = { hint: Aq1Hint };

/** The quiet caption under the details for a memo the AQ1 fund reads as foreign. */
const Aq1MemoHint = ({ hint }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  if (hint === 'none') {
    return undefined;
  }
  return (
    <Text
      testID={`send.confirm.aq1-${hint}`}
      accessibilityRole="alert"
      variant="caption"
      tone="muted"
      style={styles.hint}
    >
      {translate(`send.aq1-${hint}`) as string}
    </Text>
  );
};

const styles = StyleSheet.create({
  hint: { marginTop: space16, textAlign: 'center' },
});

export default Aq1MemoHint;
