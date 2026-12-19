import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Banner from '@ui/widgets/Banner';
import Button from '@ui/primitives/Button';
import Checkbox from '@ui/primitives/Checkbox';
import { space8, space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import type { ZnsPinCheck } from '@app/uris/znsPin';

type Props = {
  check: ZnsPinCheck;
  alias: string;
  /** Drops the saved address of the name. */
  onForget?: (name: string) => void;
  /** The user checked the new address with the recipient. */
  acknowledged: boolean;
  onAcknowledge: (acknowledged: boolean) => void;
};

const styles = StyleSheet.create({
  forget: { marginTop: space8, alignItems: 'center' },
});

/** The warning and the acknowledgement for a ZNS name that pointed to another address when the user last paid it. */
const ZnsPinNote = ({
  check,
  alias,
  onForget,
  acknowledged,
  onAcknowledge,
}: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (check.kind !== 'changed') {
    return undefined;
  }
  const title = t('send.zns-pin-changed-title').replace(
    '{name}',
    alias || check.name,
  );
  const body = t('send.zns-pin-changed');
  return (
    <View testID="send.confirm.zns-pin-changed" style={{ marginTop: space16 }}>
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLabel={`${title}. ${body}`}
      >
        <Banner tone="warning" title={title}>
          {body}
        </Banner>
      </View>
      <Checkbox
        testID="send.confirm.zns-pin-ack"
        label={t('send.zns-pin-ack')}
        checked={acknowledged}
        onChange={onAcknowledge}
      />
      {onForget && (
        <View style={styles.forget}>
          <Button
            testID="send.confirm.zns-pin-forget"
            variant="text"
            size="small"
            inline
            title={t('send.zns-pin-forget')}
            onPress={() => onForget(check.name)}
          />
        </View>
      )}
    </View>
  );
};

export default ZnsPinNote;
