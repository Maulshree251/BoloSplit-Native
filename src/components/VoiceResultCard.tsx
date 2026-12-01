import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  AppTheme,
  formatCategoryLabel,
  getCategoryVisual,
  withAlpha,
} from '@/theme/appTheme';
import { isSoloExpense, type VoiceIngestResponse } from '@/types/models';
import { formatINR } from '@/utils/currency';
import { getVoiceActionBadgeMeta } from '@/utils/voice';

interface VoiceResultCardProps {
  response: VoiceIngestResponse;
}

/**
 * Scrollable result card displaying AI voice outcomes: shared expenses,
 * solo expenses, settlement confirmation, and balance summary snapshots.
 */
export function VoiceResultCard({ response }: VoiceResultCardProps) {
  const badge = getVoiceActionBadgeMeta(response);
  const spoken = response.spoken_confirmation?.trim();

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.badgePill,
          { backgroundColor: withAlpha(badge.color, 0.14) },
        ]}
      >
        <Ionicons name={badge.icon} size={15} color={badge.color} />
        <Text style={[styles.badgeText, { color: badge.color }]}>{badge.title}</Text>
      </View>

      {spoken ? <Text style={styles.spokenText}>{spoken}</Text> : null}

      {response.expenses.map((expense) => {
        const visual = getCategoryVisual(expense.category);
        const solo = isSoloExpense(expense);
        let subtitle: string;
        if (solo) {
          subtitle = `Self (Personal) • ${formatCategoryLabel(expense.category)}`;
        } else if (!expense.group_id && expense.splits.length === 1) {
          subtitle = `Charged to friend • Paid by ${expense.payer_name || 'You'}`;
        } else {
          subtitle = `Split among ${Math.max(1, expense.splits.length)} • Paid by ${
            expense.payer_name || 'You'
          }`;
        }

        return (
          <View key={expense.id} style={styles.itemCard}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: withAlpha(visual.color, 0.14) },
              ]}
            >
              <Ionicons name={visual.icon} size={18} color={visual.color} />
            </View>
            <View style={styles.itemMeta}>
              <Text style={styles.itemTitle} numberOfLines={2}>
                {expense.description}
              </Text>
              <Text
                style={[styles.itemSubtitle, solo && { color: AppTheme.colors.brand }]}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            </View>
            <Text style={styles.itemAmount}>{formatINR(expense.amount)}</Text>
          </View>
        );
      })}

      {response.self_expenses.map((expense) => {
        const visual = getCategoryVisual(expense.category);
        return (
          <View key={expense.id} style={styles.itemCard}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: withAlpha(visual.color, 0.14) },
              ]}
            >
              <Ionicons name={visual.icon} size={18} color={visual.color} />
            </View>
            <View style={styles.itemMeta}>
              <Text style={styles.itemTitle} numberOfLines={2}>
                {expense.description}
              </Text>
              <Text
                style={[styles.itemSubtitle, { color: AppTheme.colors.brand }]}
                numberOfLines={1}
              >
                Self (Personal) • {formatCategoryLabel(expense.category)}
              </Text>
            </View>
            <Text style={styles.itemAmount}>{formatINR(expense.amount)}</Text>
          </View>
        );
      })}

      {response.settlement ? (
        <View style={styles.itemCard}>
          <View
            style={[
              styles.iconBox,
              { backgroundColor: withAlpha(AppTheme.colors.owedPositive, 0.14) },
            ]}
          >
            <Ionicons
              name="checkmark-done"
              size={18}
              color={AppTheme.colors.owedPositive}
            />
          </View>
          <View style={styles.itemMeta}>
            <Text style={styles.itemTitle} numberOfLines={2}>
              {response.settlement.payer_name || 'You'} paid{' '}
              {response.settlement.payee_name || 'Friend'}
            </Text>
            <Text style={styles.itemSubtitle} numberOfLines={1}>
              {response.settlement.payment_method}
            </Text>
          </View>
          <Text style={[styles.itemAmount, { color: AppTheme.colors.owedPositive }]}>
            {formatINR(response.settlement.amount)}
          </Text>
        </View>
      ) : null}

      {response.balance_summary ? (
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Owed to you</Text>
            <Text
              style={[styles.summaryValue, { color: AppTheme.colors.owedPositive }]}
            >
              {formatINR(response.balance_summary.total_owed_to_you)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>You owe</Text>
            <Text
              style={[styles.summaryValue, { color: AppTheme.colors.owedNegative }]}
            >
              {formatINR(response.balance_summary.total_you_owe)}
            </Text>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    width: '100%',
    maxHeight: 420,
  },
  content: {
    gap: 12,
    paddingBottom: 6,
  },
  badgePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  spokenText: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '500',
    color: AppTheme.colors.textPrimary,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: AppTheme.radii.lg,
    backgroundColor: AppTheme.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AppTheme.colors.border,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemMeta: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  itemSubtitle: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  itemAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  summaryCard: {
    borderRadius: AppTheme.radii.lg,
    backgroundColor: AppTheme.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AppTheme.colors.border,
    padding: 14,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: AppTheme.colors.border,
  },
  summaryLabel: {
    fontSize: 13,
    color: AppTheme.colors.textSecondary,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
