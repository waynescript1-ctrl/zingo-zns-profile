import React, { useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Button from '@ui/primitives/Button';
import Text from '@ui/primitives/Text';
import { space4, space8 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';

/** A warning that has an explanation behind its Why? link. */
export type WhyTopic =
  | 'lookalike'
  | 'changed'
  | 'contact-changed'
  | 'reregistered'
  | 'fresh'
  | 'public'
  | 'unchecked'
  | 'nym-differs'
  | 'qr-mismatch'
  | 'qr-nobody'
  | 'qr-unreachable'
  | 'qr-unchecked'
  | 'qr-lookalike'
  | 'clipboard-swap';

export const WHY_TOPICS: readonly WhyTopic[] = [
  'lookalike',
  'changed',
  'contact-changed',
  'reregistered',
  'fresh',
  'public',
  'unchecked',
  'nym-differs',
  'qr-mismatch',
  'qr-nobody',
  'qr-unreachable',
  'qr-unchecked',
  'qr-lookalike',
  'clipboard-swap',
];

type Props = {
  topic: WhyTopic;
  /** Centres the link under a centred caption. */
  center?: boolean;
  /** The name the text speaks of, for a text with `{name}`. */
  name?: string;
};

/** A Why? link under a warning that opens what the attack looks like and what to do. */
const WhyNote = ({ topic, center = false, name = '' }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) =>
    (translate(key) as string).split('{name}').join(name);
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.box, center && styles.center]}>
      <Button
        testID={`send.why.${topic}`}
        variant="text"
        size="small"
        inline
        title={t(open ? 'send.why-close' : 'send.why')}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <View testID={`send.why.${topic}.text`} style={styles.text}>
          <Text variant="bodySmall">{t(`send.why-${topic}-attack`)}</Text>
          <Text variant="bodySmall" tone="muted">
            {t(`send.why-${topic}-todo`)}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { marginTop: space4, alignItems: 'flex-start' },
  center: { alignItems: 'center' },
  text: { gap: space8, marginTop: space4 },
});

export default WhyNote;
