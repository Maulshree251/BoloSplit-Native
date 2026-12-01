import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, getBalanceColor } from '@/theme/appTheme';
import type { BalanceSummary } from '@/types/models';
import { formatINR, parseAmount } from '@/utils/currency';
import { TintedCardSurface } from './TintedCardSurface';

interface BalanceBannerCardProps {
  summary: BalanceSummary;
}

/**
 * Splitwise-style net balance banner with proportional owed-vs-owing bar,
 * matching iOS BalanceBannerCard.
 */
export function BalanceBannerCard({ summary }: BalanceBannerCardProps) {
  const owedToYou = Math.max(0, parseAmount(summary.total_owed_to_you));
  const youOwe = Math.max(0, parseAmount(summary.total_you_owe));
  const netTotal = parseAmount(summary.net_total);

  const netTint = getBalanceColor(netTotal);
  const hasAnyBalance = owedToYou > 0 || youOwe > 0;
  const totalVolume = owedToYou + youOwe;
  const owedRatio = totalVolume > 0 ? owedToYou / totalVolume : 0.5;

  const headline =
    netTotal > 0
      ? `Overall, you are owed ${formatINR(netTotal)}`
      : netTotal < 0
        ? `Overall, you owe ${formatINR(Math.abs(netTotal))}`
        : 'Overall, you are all settled up!';

  const statusIcon =
    netTotal > 0
      ? 'arrow-down-circle'
      : netTotal < 0
        ? 'arrow-up-circle'
        : 'checkmark-circle';

  return (
    <TintedCardSurface tint={netTint} style={styles.card}>
      <View style={styles.headlineRow}>
        <Ionicons name={statusIcon} size={22} color={netTint} />
        <Text style={[styles.headlineText, { color: netTint }]}>{headline}</Text>
      </View>

      {hasAnyBalance ? (
        <View style={styles.ratioTrack}>
          {owedToYou > 0 ? (
            <LinearGradient
              colors={[AppTheme.colors.owedPositive, '#23C488']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[
                styles.ratioBar,
                { flex: Math.max(owedRatio, 0.04) },
              ]}
            />
          ) : null}
          {youOwe > 0 ? (
            <LinearGradient
              colors={[AppTheme.colors.owedNegative, '#F07154']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[
                styles.ratioBar,
                { flex: Math.max(1 - owedRatio, 0.04) },
              ]}
            />
          ) : null}
        </View>
      ) : null}

      <View style={styles.columnsRow}>
        <View style={styles.metricColumn}>
          <Text style={styles.metricLabel}>Owed to you</Text>
          <Text style={[styles.metricValue, { color: AppTheme.colors.owedPositive }]}>
            {formatINR(owedToYou)}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.metricColumn}>
          <Text style={styles.metricLabel}>You owe</Text>
          <Text style={[styles.metricValue, { color: AppTheme.colors.owedNegative }]}>
            {formatINR(youOwe)}
          </Text>
        </View>
      </View>
    </TintedCardSurface>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 14,
  },
  headlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headlineText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  ratioTrack: {
    flexDirection: 'row',
    height: 6,
    gap: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  ratioBar: {
    height: 6,
    borderRadius: 999,
  },
  columnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  metricColumn: {
    gap: 3,
  },
  metricLabel: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: AppTheme.colors.border,
  },
});
