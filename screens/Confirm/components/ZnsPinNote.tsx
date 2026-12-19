import React, { useContext } from 'react';
import WhyNote from '@screens/Send/components/WhyNote';
import { WARNING_KEYS } from '@screens/Send/components/warningKeys';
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

/** The warning and the acknowledgement for a ZNS name that moved or was registered again since the user last paid it. */
const ZnsPinNote = ({
  check,
  alias,
  onForget,
  acknowledged,
  onAcknowledge,
}: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (
    check.kind !== 'changed' &&
    check.kind !== 'reregistered' &&
    check.kind !== 'unread'
  ) {
    return undefined;
  }
  const name = alias || check.name;
  const again = check.kind === 'reregistered';
  const unread = check.kind === 'unread';
  const moved = (again || unread) && check.moved;
  const keys =
    WARNING_KEYS[
      unread
        ? moved
          ? 'pin-unread-moved'
          : 'pin-unread'
        : again
          ? moved
            ? 'pin-reregistered-moved'
            : 'pin-reregistered'
          : 'pin-changed'
    ];
  const title = unread
    ? t('send.zns-pin-unread-title').replace('{name}', name)
    : again
      ? t('send.zns-pin-reregistered-title')
      : t('send.zns-pin-changed-title').replace('{name}', name);
  const body = unread
    ? t(
        check.moved ? 'send.zns-pin-unread-moved' : 'send.zns-pin-unread',
      ).replace('{name}', name)
    : again
      ? t(
          check.moved
            ? 'send.zns-pin-reregistered-moved'
            : 'send.zns-pin-reregistered',
        ).replace('{name}', name)
      : t('send.zns-pin-changed');
  return (
    <View
      testID={
        unread
          ? 'send.confirm.zns-pin-unread'
          : again
            ? 'send.confirm.zns-pin-reregistered'
            : 'send.confirm.zns-pin-changed'
      }
      style={{ marginTop: space16 }}
    >
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLabel={`${title}. ${body}`}
      >
        <Banner tone="warning" title={title}>
          {body}
        </Banner>
      </View>
      <WhyNote topic={keys.why} />
      <Checkbox
        testID="send.confirm.zns-pin-ack"
        label={t(keys.tick ?? '')}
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
