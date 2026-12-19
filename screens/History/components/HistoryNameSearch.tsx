import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { space20, space4 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import TextField from '@ui/primitives/TextField';
import Text from '@ui/primitives/Text';

type HistoryNameSearchProps = {
  query: string;
  onChangeQuery: (query: string) => void;
};

/** The field that finds payments by the ZNS name History already shows for them. */
export function HistoryNameSearch({
  query,
  onChangeQuery,
}: HistoryNameSearchProps) {
  const { translate, historyNames } = useContext(ContextAppLoaded);
  const label = translate('history.name-search') as string;
  return (
    <View style={styles.frame}>
      <TextField
        testID="history.name-search"
        label=""
        accessibilityLabel={label}
        placeholder={label}
        value={query}
        onChangeText={onChangeQuery}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={70}
        clearable
        clearLabel={translate('clear') as string}
        returnKeyType="search"
        footer={
          historyNames ? undefined : (
            <Text
              testID="history.name-search.off"
              variant="bodySmall"
              tone="muted"
              style={styles.hint}
            >
              {translate('history.name-search-off') as string}
            </Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { marginHorizontal: space20, marginVertical: space4 },
  hint: { marginTop: -space4 },
});
