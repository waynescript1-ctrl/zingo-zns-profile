import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Text from '@ui/primitives/Text';
import Checkbox from '@ui/primitives/Checkbox';
import Banner from '@ui/widgets/Banner';
import Tag from '@ui/widgets/Tag';
import { space16, space8 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import Utils from '@app/utils';
import type { ZcashMeCheck, ZcashMeProfile } from '@app/uris/zcashMeProfile';

type Props = {
  check: ZcashMeCheck;
  /** The address this payment goes to. */
  address?: string;
  /** Shows the tick box of another address when no other note on the review shows one. */
  withAck?: boolean;
  acknowledged?: boolean;
  onAcknowledge?: (acknowledged: boolean) => void;
};

const who = (profile: ZcashMeProfile) =>
  profile.displayName
    ? `${profile.displayName} (@${profile.username})`
    : `@${profile.username}`;

const linksLine = (profile: ZcashMeProfile) =>
  profile.links.map(link => `${link.platform}: ${link.label}`).join(' · ');

/** The Zcash.me profile of the recipient's ZNS name, as the review shows it. */
const ZcashMeNote = ({
  check,
  address = '',
  withAck = false,
  acknowledged = false,
  onAcknowledge,
}: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;

  if (check.kind === 'none') {
    return undefined;
  }
  if (check.kind === 'unchecked') {
    return (
      <Text
        testID={
          check.mixnet
            ? 'send.confirm.zcashme-mixnet'
            : 'send.confirm.zcashme-unchecked'
        }
        accessibilityRole="text"
        variant="caption"
        tone="muted"
        style={styles.unchecked}
      >
        {t(
          check.mixnet ? 'send.zcashme-mixnet' : 'send.zcashme-unchecked',
        ).replace('{name}', check.name)}
      </Text>
    );
  }
  const { profile } = check;
  const links = linksLine(profile);
  const title = t(`send.zcashme-${check.kind}-title`).replace(
    '{who}',
    who(profile),
  );
  const body = links
    ? `${t(`send.zcashme-${check.kind}`)}\n${links}`
    : t(`send.zcashme-${check.kind}`);
  const pair =
    check.kind === 'other-address'
      ? t('send.zcashme-other-address-addresses')
          .replace('{address}', Utils.trimToSmall(address, 6))
          .replace('{other}', Utils.trimToSmall(profile.address, 6))
      : '';
  const spoken = `${title}. ${body}${pair ? ` ${pair}` : ''}${
    profile.via === 'nym' ? `. ${t('send.via-nym')}` : ''
  }`;
  return (
    <View
      testID={`send.confirm.zcashme-${check.kind}`}
      style={{ marginTop: space16 }}
    >
      <View
        accessible
        accessibilityRole={check.kind === 'other-address' ? 'alert' : 'summary'}
        accessibilityLabel={spoken}
      >
        <Banner
          tone={check.kind === 'other-address' ? 'warning' : 'info'}
          plain={check.kind !== 'other-address'}
          title={title}
          tag={
            profile.via === 'nym' && (
              <Tag tone="accent" testID="send.confirm.zcashme-via-nym">
                {t('send.via-nym')}
              </Tag>
            )
          }
        >
          {body}
        </Banner>
        {pair ? (
          <Text
            testID="send.confirm.zcashme-addresses"
            variant="caption"
            tone="muted"
            style={styles.addresses}
          >
            {pair}
          </Text>
        ) : undefined}
      </View>
      {check.kind === 'other-address' && withAck && onAcknowledge && (
        <Checkbox
          testID="send.confirm.zcashme-ack"
          label={t('send.zcashme-other-address-ack')}
          checked={acknowledged}
          onChange={onAcknowledge}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  unchecked: { marginTop: space16, textAlign: 'center' },
  addresses: { marginTop: space8 },
});

export default ZcashMeNote;
