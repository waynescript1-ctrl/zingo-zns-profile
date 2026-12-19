import React, { useContext } from 'react';
import WhyNote from '@screens/Send/components/WhyNote';
import { WARNING_KEYS } from '@screens/Send/components/warningKeys';
import { StyleSheet, View } from 'react-native';
import Banner from '@ui/widgets/Banner';
import Button from '@ui/primitives/Button';
import Checkbox from '@ui/primitives/Checkbox';
import Text from '@ui/primitives/Text';
import { space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import Utils from '@app/utils';

/** Where the second look at a name over Nym stands. */
export type NymRecheck =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'same' }
  | { kind: 'differs'; address: string }
  | { kind: 'missing' }
  | { kind: 'failed' };

type Props = {
  check: NymRecheck;
  alias: string;
  /** The address this payment goes to. */
  address: string;
  onCheck: () => void;
  /** Shows the tick box when no other note on the review shows one. */
  withAck: boolean;
  acknowledged: boolean;
  onAcknowledge: (acknowledged: boolean) => void;
};

/** A one-tap check of a clearnet name answer over Nym, and its outcome. */
const NymRecheckNote = ({
  check,
  alias,
  address,
  onCheck,
  withAck,
  acknowledged,
  onAcknowledge,
}: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (check.kind === 'idle' || check.kind === 'checking') {
    return (
      <View style={styles.button}>
        <Button
          testID="send.confirm.zns-nym-check"
          variant="text"
          size="small"
          inline
          busy={check.kind === 'checking'}
          disabled={check.kind === 'checking'}
          title={t('send.zns-nym-check')}
          onPress={onCheck}
        />
      </View>
    );
  }
  if (check.kind === 'same' || check.kind === 'failed') {
    return (
      <Text
        testID={`send.confirm.zns-nym-${check.kind}`}
        variant="caption"
        tone="muted"
        style={styles.caption}
      >
        {t(`send.zns-nym-${check.kind}`).replace('{name}', alias)}
      </Text>
    );
  }
  const title =
    check.kind === 'differs'
      ? t('send.zns-nym-differs-title').replace('{name}', alias)
      : t('send.zns-nym-missing-title').replace('{name}', alias);
  const body =
    check.kind === 'differs'
      ? t('send.zns-nym-differs')
          .replaceAll('{address}', Utils.trimToSmall(address, 6))
          .replace('{other}', Utils.trimToSmall(check.address, 6))
      : t('send.zns-nym-missing').replaceAll(
          '{address}',
          Utils.trimToSmall(address, 6),
        );
  return (
    <View testID={`send.confirm.zns-nym-${check.kind}`} style={styles.note}>
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLabel={`${title}. ${body}`}
      >
        <Banner tone="warning" title={title}>
          {body}
        </Banner>
      </View>
      <WhyNote topic={WARNING_KEYS['nym-differs'].why} />
      {withAck && (
        <Checkbox
          testID="send.confirm.zns-nym-ack"
          label={t(WARNING_KEYS['nym-differs'].tick ?? '')}
          checked={acknowledged}
          onChange={onAcknowledge}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  button: { marginTop: space16, alignItems: 'center' },
  caption: { marginTop: space16, textAlign: 'center' },
  note: { marginTop: space16 },
});

export default NymRecheckNote;
