import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { space20, space4 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import TextField from '@ui/primitives/TextField';
import Text from '@ui/primitives/Text';
import { checkSymbolMismatch } from '@app/utils/donorCodeSearch';

type DonorCodeSearchProps = {
  query: string;
  onChangeQuery: (query: string) => void;
};

/** The field that finds the donations and votes of one donor code from a receipt. */
export function DonorCodeSearch({
  query,
  onChangeQuery,
}: DonorCodeSearchProps) {
  const { translate } = useContext(ContextAppLoaded);
  const label = translate('history.donor-search') as string;
  return (
    <View style={styles.frame}>
      <TextField
        testID="history.donor-search"
        label=""
        accessibilityLabel={label}
        placeholder={label}
        value={query}
        onChangeText={onChangeQuery}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={40}
        clearable
        clearLabel={translate('clear') as string}
        returnKeyType="search"
        footer={
          checkSymbolMismatch(query) ? (
            <Text
              testID="history.donor-search.mismatch"
              variant="bodySmall"
              tone="warning"
              accessibilityRole="alert"
              style={styles.hint}
            >
              {translate('history.donor-search-mismatch') as string}
            </Text>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { marginHorizontal: space20, marginVertical: space4 },
  hint: { marginTop: -space4 },
});
