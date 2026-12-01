import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppTheme, getBalanceColor, withAlpha } from '@/theme/appTheme';
import type { ActivityTimelineItem } from '@/types/models';
import { formatINR, parseAmount } from '@/utils/currency';
import { formatDateOnly } from '@/utils/date';

interface TimelineRowProps {
  item: ActivityTimelineItem;
  /** In group timelines, 0 net impact shows total amount in muted secondary style. */
  showTotalWhenNeutral?: boolean;
  onPress?: () => void;
  onUndoSettlement?: () => void;
  onDeleteExpense?: () => void;
}

/**
 * Shared expense / settlement row matching BilateralTimelineRow & GroupTimelineRow on iOS.
 */
export function TimelineRow({
  item,
  showTotalWhenNeutral = false,
  onPress,
  onUndoSettlement,
  onDeleteExpense,
}: TimelineRowProps) {
  const isSettlement = item.type.toUpperCase() === 'SETTLEMENT';
  const netImpact = parseAmount(item.your_net_impact);
  const totalAmount = parseAmount(item.total_amount);
  const iconTint = isSettlement ? AppTheme.colors.owedPositive : AppTheme.colors.brand;
  const impactTint = getBalanceColor(netImpact);

  const impactLabel = isSettlement
    ? netImpact >= 0
      ? 'you paid'
      : 'received'
    : netImpact > 0
      ? 'you lent'
      : netImpact < 0
        ? 'you borrowed'
        : 'even';

  const rowContent = (
    <View style={styles.row}>
      <View style={[styles.iconBox, { backgroundColor: withAlpha(iconTint, 0.14) }]}>
        <Ionicons
          name={isSettlement ? 'checkmark-done-circle' : 'receipt'}
          size={20}
          color={iconTint}
        />
      </View>

      <View style={styles.textCol}>
        <Text style={styles.title} numberOfLines={1}>
          {item.description}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {item.payer_name} paid {formatINR(totalAmount)}
        </Text>
        <Text style={styles.date}>{formatDateOnly(item.date)}</Text>
      </View>

      <View style={styles.rightCol}>
        {showTotalWhenNeutral && netImpact === 0 ? (
          <Text style={styles.neutralTotal}>{formatINR(totalAmount)}</Text>
        ) : (
          <View style={styles.amountAlign}>
            <Text style={[styles.impactLabel, { color: impactTint }]}>
              {impactLabel}
            </Text>
            <Text style={[styles.impactAmount, { color: impactTint }]}>
              {formatINR(Math.abs(netImpact))}
            </Text>
          </View>
        )}

        {isSettlement && onUndoSettlement ? (
          <Pressable
            onPress={onUndoSettlement}
            hitSlop={8}
            style={({ pressed }) => [styles.undoChip, pressed && styles.pressed]}
            accessibilityLabel="Undo settlement"
          >
            <Ionicons name="arrow-undo" size={12} color={AppTheme.colors.owedNegative} />
            <Text style={styles.undoText}>Undo</Text>
          </Pressable>
        ) : !isSettlement && onDeleteExpense ? (
          <Pressable
            onPress={onDeleteExpense}
            hitSlop={8}
            style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}
            accessibilityLabel="Delete expense"
          >
            <Ionicons name="trash" size={14} color={AppTheme.colors.owedNegative} />
          </Pressable>
        ) : !isSettlement && onPress ? (
          <Ionicons
            name="chevron-forward"
            size={15}
            color={AppTheme.colors.textTertiary}
          />
        ) : null}
      </View>
    </View>
  );

  if (onPress && !isSettlement) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => pressed && styles.rowPressed}
      >
        {rowContent}
      </Pressable>
    );
  }

  return rowContent;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  date: {
    fontSize: 11,
    color: AppTheme.colors.textTertiary,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountAlign: {
    alignItems: 'flex-end',
    gap: 2,
  },
  impactLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  impactAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  neutralTotal: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
  },
  undoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: withAlpha(AppTheme.colors.owedNegative, 0.14),
  },
  undoText: {
    fontSize: 11,
    fontWeight: '600',
    color: AppTheme.colors.owedNegative,
  },
  iconAction: {
    padding: 6,
  },
  pressed: {
    opacity: 0.7,
  },
});
