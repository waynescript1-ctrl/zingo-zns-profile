import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  radiusMd,
  space12,
  space20,
  space4,
  space8,
  useTheme,
} from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import Pressable from '@ui/primitives/Pressable';
import Chip from '@ui/primitives/Chip';
import Text from '@ui/primitives/Text';
import { useAmountReveal } from '@ui/widgets/PrivateAmount';
import { formatAmount, formatInteger } from '@app/utils/formatAmount';
import { campaignLines, zecOf } from '@screens/History/campaignTotals';
import type { CampaignTotal, Tally } from '@screens/History/campaignTotals';

type CampaignTotalsProps = {
  totals: ReadonlyArray<CampaignTotal>;
  /** The campaign the list is narrowed to. */
  campaign?: string;
  onSelect: (slug: string) => void;
  onClear: () => void;
};

/** The donations of each fund campaign over the list, or the chip of the one campaign it shows. */
export function CampaignTotals({
  totals,
  campaign,
  onSelect,
  onClear,
}: CampaignTotalsProps) {
  const { translate, info } = useContext(ContextAppLoaded);
  const { colors } = useTheme();
  const amounts = useAmountReveal();
  const t = (key: string) => (translate(key) as string).trim();

  if (campaign !== undefined) {
    return (
      <View style={styles.chipRow}>
        <Chip
          testID="history.campaign-chip"
          accessibilityLabel={t('history.campaign-chip').replace(
            '{slug}',
            campaign,
          )}
          selected
          onPress={onClear}
        >
          {campaign}
        </Chip>
        <Pressable
          kind="link"
          testID="history.campaign-clear"
          accessibilityRole="button"
          accessibilityLabel={t('history.campaign-clear')}
          hitSlop={space8}
          onPress={onClear}
          style={styles.clear}
        >
          <Text
            variant="caption"
            style={{ ...styles.bold, color: colors.fgAccent }}
          >
            {t('clear')}
          </Text>
        </Pressable>
      </View>
    );
  }

  if (totals.length === 0) {
    return undefined;
  }

  const { lines, more } = campaignLines(totals);
  const figure = (key: string, tally: Tally) =>
    t(key)
      .replace('{count}', formatInteger(tally.count))
      .replace(
        '{amount}',
        amounts.show(`${formatAmount(zecOf(tally))} ${info.currencyName}`),
      );

  return (
    <View
      testID="history.campaigns"
      style={[styles.frame, { borderColor: colors.borderMuted }]}
    >
      <Text variant="caption" tone="muted" style={styles.title}>
        {t('history.campaigns')}
      </Text>
      {lines.map(total => (
        <Pressable
          key={total.slug}
          kind="row"
          testID={`history.campaign.${total.slug}`}
          accessibilityRole="button"
          accessibilityLabel={t('history.campaign-show').replace(
            '{slug}',
            total.slug,
          )}
          onPress={() => onSelect(total.slug)}
          style={styles.line}
        >
          <Text variant="bodySmall" numberOfLines={1} style={styles.slug}>
            {total.slug}
          </Text>
          <View style={styles.figures}>
            {total.received.count > 0 && (
              <Text variant="caption" tone="accent" numberOfLines={1}>
                {figure('history.campaign-received', total.received)}
              </Text>
            )}
            {total.yours.count > 0 && (
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {figure('history.campaign-yours', total.yours)}
              </Text>
            )}
          </View>
        </Pressable>
      ))}
      {more > 0 && (
        <Text
          testID="history.campaigns.more"
          variant="caption"
          tone="muted"
          style={styles.more}
        >
          {t('history.campaign-more').replace('{count}', formatInteger(more))}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    marginHorizontal: space20,
    marginVertical: space4,
    paddingVertical: space8,
    borderRadius: radiusMd,
    borderWidth: 1,
  },
  title: { paddingHorizontal: space12, paddingBottom: space4 },
  line: { paddingHorizontal: space12, paddingVertical: space8 },
  slug: { fontWeight: '600' },
  figures: { marginTop: space4 },
  more: { paddingHorizontal: space12, paddingTop: space4 },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: space8,
    marginHorizontal: space20,
    marginVertical: space4,
  },
  clear: { paddingHorizontal: space8, paddingVertical: space4 },
  bold: { fontWeight: '700' },
});
