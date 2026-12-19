import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Text from '@ui/primitives/Text';
import Banner from '@ui/widgets/Banner';
import Tag from '@ui/widgets/Tag';
import { space8, space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import type { ZcashMeCheck, ZcashMeProfile } from '@app/uris/zcashMeProfile';

type Props = { check: ZcashMeCheck };

const who = (profile: ZcashMeProfile) =>
  profile.displayName
    ? `${profile.displayName} (@${profile.username})`
    : `@${profile.username}`;

const linksLine = (profile: ZcashMeProfile) =>
  profile.links.map(link => `${link.platform}: ${link.label}`).join(' · ');

/** The Zcash.me profile of the recipient's ZNS name, as the review shows it. */
const ZcashMeNote = ({ check }: Props) => {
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
  return (
    <View
      testID={`send.confirm.zcashme-${check.kind}`}
      accessible
      accessibilityRole={check.kind === 'other-address' ? 'alert' : 'summary'}
      accessibilityLabel={
        profile.via === 'nym'
          ? `${title}. ${body}. ${t('send.via-nym')}`
          : `${title}. ${body}`
      }
      style={{ marginTop: space16 }}
    >
      {profile.via === 'nym' && (
        <View style={styles.via}>
          <Tag tone="accent" testID="send.confirm.zcashme-via-nym">
            {t('send.via-nym')}
          </Tag>
        </View>
      )}
      <Banner
        tone={check.kind === 'other-address' ? 'warning' : 'info'}
        plain={check.kind !== 'other-address'}
        title={title}
      >
        {body}
      </Banner>
    </View>
  );
};

const styles = StyleSheet.create({
  unchecked: { marginTop: space16, textAlign: 'center' },
  via: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: space8 },
});

export default ZcashMeNote;
