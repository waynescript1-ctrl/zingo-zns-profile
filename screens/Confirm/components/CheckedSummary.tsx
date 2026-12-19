import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { getBuildNumber, getVersion } from 'react-native-device-info';
import Text from '@ui/primitives/Text';
import Button from '@ui/primitives/Button';
import { space8, space16 } from '@app/theme';
import { SnackbarDurationEnum } from '@app/AppState';
import { ContextAppLoaded } from '@app/context';
import DetailRows, { DetailRow } from '@screens/Swap/components/DetailRows';
import type { CheckedSummary as Summary } from '@app/uris/checkedSummary';

type Props = { summary?: Summary };

const WARN_PIN = new Set(['changed', 'reregistered', 'unread']);
const WARN_LABEL = new Set([
  'mismatch',
  'nobody',
  'unreachable',
  'unchecked',
  'lookalike',
]);

/** One compact table on the review of what was checked about the name or request label behind the payment. */
/** A run of 26 or more letters and digits, as in every Zcash address. */
const ADDRESS_LIKE = /[0-9A-Za-z]{26,}/;

export const checkReport = (
  title: string,
  version: string,
  rows: DetailRow[],
): string =>
  [
    title,
    version,
    ...rows
      .filter(row => !ADDRESS_LIKE.test(row.value))
      .map(row => `${row.label}: ${row.value}`),
  ].join('\n');

const CheckedSummary = ({ summary }: Props) => {
  const { translate, addLastSnackbar } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (!summary) {
    return undefined;
  }
  const { answer, pin, label } = summary;
  const rows: DetailRow[] = [
    {
      testID: 'send.confirm.checked.name',
      label: t('send.checked-name'),
      value: summary.name,
      wrap: true,
    },
    {
      testID: 'send.confirm.checked.source',
      label: t('send.checked-source'),
      value: t(`send.checked-source-${summary.source}`),
    },
    {
      testID: 'send.confirm.checked.route',
      label: t('send.checked-route'),
      value: t(`send.checked-route-${summary.route}`),
      tone: summary.route === 'nym' ? 'nym' : undefined,
    },
    {
      testID: 'send.confirm.checked.answer',
      label: t('send.checked-answer'),
      value: t(`send.checked-answer-${answer.kind}`).replace(
        '{n}',
        answer.kind === 'minutes' ? String(answer.n) : '',
      ),
      tone: answer.kind === 'none' ? 'warning' : undefined,
    },
  ];
  if (pin) {
    rows.push({
      testID: 'send.confirm.checked.pin',
      label: t('send.checked-pin'),
      value: t(`send.checked-pin-${pin}`),
      tone: WARN_PIN.has(pin) ? 'warning' : undefined,
    });
  }
  if (summary.age) {
    rows.push({
      testID: 'send.confirm.checked.age',
      label: t('send.checked-age'),
      value: t(`send.checked-age-${summary.age}`),
    });
  }
  if (label) {
    rows.push({
      testID: 'send.confirm.checked.label',
      label: t('send.checked-label'),
      value: t(`send.checked-label-${label}`),
      tone: WARN_LABEL.has(label) ? 'warning' : undefined,
    });
  }
  return (
    <View testID="send.confirm.checked" style={{ marginTop: space16 }}>
      <Text
        variant="caption"
        tone="muted"
        accessibilityRole="header"
        style={{ marginBottom: space8 }}
      >
        {t('send.checked-title')}
      </Text>
      <DetailRows rows={rows} />
      <Button
        testID="send.confirm.checked.copy"
        variant="text"
        size="small"
        inline
        title={t('send.checked-report-copy')}
        onPress={() => {
          Clipboard.setString(
            checkReport(
              t('send.checked-report-title'),
              t('send.checked-report-version').replace(
                '{version}',
                `${getVersion()} (${getBuildNumber()})`,
              ),
              rows,
            ),
          );
          addLastSnackbar(
            t('send.checked-report-copied'),
            SnackbarDurationEnum.short,
          );
        }}
        style={styles.copy}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  copy: { alignSelf: 'flex-start', marginTop: space8 },
});

export default CheckedSummary;
