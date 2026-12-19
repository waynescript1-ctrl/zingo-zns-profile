import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';

import { space4 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import { addressWords } from '@app/uris/addressWords';
import Text from '@ui/primitives/Text';

type Props = {
  testID: string;
  address: string;
  /** Aligns the two lines to the start of the row; centred by default. */
  alignStart?: boolean;
  /** Shows the words line alone, without the note. */
  compact?: boolean;
};

/** The four words of an address in the app language, with what they prove. */
export default function AddressWords({
  testID,
  address,
  alignStart,
  compact,
}: Props) {
  const { translate, language } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  const words = addressWords(address, language).join(' · ');
  const align = alignStart ? styles.start : styles.center;

  return (
    <View testID={testID} style={styles.block}>
      <Text
        testID={`${testID}.words`}
        variant="bodySmall"
        selectable
        style={[styles.words, align]}
      >
        {t('addresswords.label').replace('{words}', words)}
      </Text>
      {!compact && (
        <Text
          testID={`${testID}.note`}
          variant="caption"
          tone="muted"
          style={align}
        >
          {t('addresswords.note')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space4 },
  words: { fontWeight: '600' },
  center: { textAlign: 'center' },
  start: { textAlign: 'left' },
});
