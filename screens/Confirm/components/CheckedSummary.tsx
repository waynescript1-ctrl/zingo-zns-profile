import React, { useContext } from 'react';
import { View } from 'react-native';
import Text from '@ui/primitives/Text';
import { space8, space16 } from '@app/theme';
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
const CheckedSummary = ({ summary }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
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
    </View>
  );
};

export default CheckedSummary;
