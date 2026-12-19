import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { space4, space8 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import Button from '@ui/primitives/Button';
import Text from '@ui/primitives/Text';
import { ROW_TEXT_INSET } from './AddressRowHead';

/** Where the check of a contact's pinned ZNS name stands. */
export type ZnsRecheck =
  | { kind: 'due' }
  | { kind: 'checking' }
  | { kind: 'current' }
  | { kind: 'changed' }
  | { kind: 'reregistered' }
  | { kind: 'gone' }
  | { kind: 'unchecked' };

type Props = {
  testID: string;
  alias: string;
  state: ZnsRecheck;
  onCheck: () => void;
};

const TONE = {
  due: 'muted',
  checking: 'muted',
  current: 'accent',
  changed: 'danger',
  reregistered: 'danger',
  gone: 'danger',
  unchecked: 'warning',
} as const;

/** The reminder to check a contact's pinned ZNS name again, and what the check found. */
const ZnsRecheckLine = ({ testID, alias, state, onCheck }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  const offer = state.kind === 'due' || state.kind === 'unchecked';
  return (
    <View style={styles.line}>
      <Text
        testID={`${testID}-${state.kind}`}
        accessibilityRole="text"
        variant="caption"
        tone={TONE[state.kind]}
        style={styles.text}
      >
        {t(`addressbook.zns-recheck-${state.kind}`).replace('{name}', alias)}
      </Text>
      {offer && (
        <Button
          testID={testID}
          variant="text"
          size="small"
          inline
          title={t('addressbook.zns-recheck')}
          accessibilityLabel={`${t('addressbook.zns-recheck')}, ${alias}`}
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
  text: { flex: 1 },
  check: { paddingHorizontal: space8 },
});

export default ZnsRecheckLine;
