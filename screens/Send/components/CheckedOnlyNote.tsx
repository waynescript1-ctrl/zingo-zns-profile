import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Banner from '@ui/widgets/Banner';
import Button from '@ui/primitives/Button';
import { space8, space12 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';

type Props = {
  /** Opens the form that saves the address in To as a contact. */
  onSave: () => void;
  /** Checks the name of the request in To, when it has one left to check. */
  onCheck?: () => void;
};

/** The row that says why Only checked recipients holds the review, with what clears it. */
const CheckedOnlyNote = ({ onSave, onCheck }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  return (
    <View testID="send.checked-only" style={styles.box}>
      <View accessible accessibilityRole="alert">
        <Banner tone="warning" title={t('send.checked-only-title')}>
          {t('send.checked-only')}
        </Banner>
      </View>
      <View style={styles.buttons}>
        {onCheck && (
          <Button
            testID="send.checked-only-check"
            variant="text"
            size="small"
            inline
            title={t('send.checked-only-check')}
            onPress={onCheck}
          />
        )}
        <Button
          testID="send.checked-only-save"
          variant="text"
          size="small"
          inline
          title={t('send.checked-only-save')}
          onPress={onSave}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  box: { marginTop: space12 },
  buttons: { flexDirection: 'row', gap: space12, marginTop: space8 },
});

export default CheckedOnlyNote;
