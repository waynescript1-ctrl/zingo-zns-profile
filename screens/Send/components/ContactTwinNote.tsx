import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Banner from '@ui/widgets/Banner';
import { space12 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';

type Props = {
  /** The saved or paid name the request label is drawn like. */
  known: string;
};

/** The yellow row for a request label drawn like a saved name without being it. */
const ContactTwinNote = ({ known }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  const text = t('send.contact-twin').replace('{known}', known);
  return (
    <View
      testID="send.contact-twin"
      accessible
      accessibilityRole="alert"
      accessibilityLabel={text}
      style={styles.box}
    >
      <Banner tone="warning" title={t('send.contact-twin-title')}>
        {text}
      </Banner>
    </View>
  );
};

const styles = StyleSheet.create({ box: { marginTop: space12 } });

export default ContactTwinNote;
