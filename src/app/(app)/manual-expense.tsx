import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FilterChipStrip } from '@/components/FilterChipStrip';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import {
  AppTheme,
  EXPENSE_CATEGORIES,
  formatCategoryLabel,
  getCategoryVisual,
  withAlpha,
} from '@/theme/appTheme';
import type { ExpenseSplitCreate } from '@/types/models';
import {
  formatINR,
  fromPaise,
  parseAmount,
  toPaise,
} from '@/utils/currency';
import {
  calculateEqualSplits,
  getExactSplitRemainingPaise,
} from '@/utils/splits';

interface ExpenseParticipant {
  id: string;
  name: string;
  isCurrentUser: boolean;
}

type ManualSplitMode = 'equal' | 'exact';

/**
 * Manual expense creation modal supporting Equal and Exact split modes,
 * matching iOS ManualExpenseFormSheet.
 */
export default function ManualExpenseModal() {
  const router = useRouter();
  const { groupId, groupName, participantsJson } = useLocalSearchParams<{
    groupId?: string;
    groupName?: string;
    participantsJson?: string;
  }>();

  const { refreshAllFeeds } = useAppData();

  const participants = useMemo<ExpenseParticipant[]>(() => {
    if (!participantsJson) return [];
    try {
      const parsed = JSON.parse(participantsJson) as ExpenseParticipant[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [participantsJson]);

  const defaultPayerId =
    participants.find((p) => p.isCurrentUser)?.id ?? participants[0]?.id ?? '';

  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [payerId, setPayerId] = useState(defaultPayerId);
  const [category, setCategory] = useState('general');
  const [dateOffsetDays, setDateOffsetDays] = useState<0 | 1>(0);
  const [splitMode, setSplitMode] = useState<ManualSplitMode>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    participants.map((p) => p.id)
  );
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalPaise = toPaise(amountText);
  const exactRemainingPaise = getExactSplitRemainingPaise(amountText, exactAmounts);

  const isValid =
    description.trim().length > 0 &&
    totalPaise > 0 &&
    participants.length > 0 &&
    Boolean(payerId) &&
    (splitMode === 'equal'
      ? selectedIds.length > 0
      : exactRemainingPaise === 0);

  const toggleParticipant = (id: string) => {
    void Haptics.selectionAsync();
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleSubmit = async () => {
    if (!isValid || isSubmitting) return;

    let splits: ExpenseSplitCreate[];
    if (splitMode === 'equal') {
      const orderedIds = participants
        .map((p) => p.id)
        .filter((id) => selectedIds.includes(id));
      splits = calculateEqualSplits(fromPaise(totalPaise), orderedIds, payerId);
    } else {
      splits = participants
        .map((p) => {
          const valPaise = toPaise(exactAmounts[p.id]);
          if (valPaise <= 0) return null;
          const fixed = fromPaise(valPaise).toFixed(2);
          return {
            user_id: p.id,
            owed_amount: fixed,
            split_type: 'EXACT',
            split_value: fixed,
          } satisfies ExpenseSplitCreate;
        })
        .filter((s): s is NonNullable<typeof s> => s !== null);
    }

    const expenseDate = new Date();
    if (dateOffsetDays === 1) {
      expenseDate.setDate(expenseDate.getDate() - 1);
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await ledgerService.createExpense({
        description: description.trim(),
        amount: fromPaise(totalPaise).toFixed(2),
        currency: 'INR',
        payer_id: payerId,
        group_id: groupId || null,
        category,
        expense_date: expenseDate.toISOString(),
        splits,
      });
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to save expense.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Add Expense"
        confirmDisabled={!isValid || isSubmitting}
        onCancel={() => router.back()}
        onConfirm={() => void handleSubmit()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {groupName ? (
            <View style={styles.groupBanner}>
              <Ionicons name="people" size={16} color={AppTheme.colors.brand} />
              <Text style={styles.groupBannerText}>Group: {groupName}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>EXPENSE DETAILS</Text>
            <View style={styles.card}>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Description (e.g. Dinner, Cab, Groceries)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                style={[styles.input, styles.inputDivider]}
              />
              <View style={styles.amountRow}>
                <Text style={styles.currencySymbol}>₹</Text>
                <TextInput
                  value={amountText}
                  onChangeText={setAmountText}
                  placeholder="0.00"
                  placeholderTextColor={AppTheme.colors.textTertiary}
                  keyboardType="decimal-pad"
                  style={styles.amountInput}
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PAID BY</Text>
            <FilterChipStrip
              options={participants.map((p) => ({
                id: p.id,
                label: p.isCurrentUser ? `${p.name} (You)` : p.name,
              }))}
              selectedId={payerId}
              onSelect={setPayerId}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>CATEGORY</Text>
            <FilterChipStrip
              options={EXPENSE_CATEGORIES.map((cat) => {
                const vis = getCategoryVisual(cat);
                return {
                  id: cat,
                  label: formatCategoryLabel(cat),
                  icon: vis.icon,
                  iconColor: vis.color,
                };
              })}
              selectedId={category}
              onSelect={setCategory}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>DATE</Text>
            <FilterChipStrip
              options={[
                { id: '0', label: 'Today', icon: 'calendar-outline' },
                { id: '1', label: 'Yesterday', icon: 'calendar-outline' },
              ]}
              selectedId={String(dateOffsetDays)}
              onSelect={(id) => setDateOffsetDays(id === '1' ? 1 : 0)}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>SPLIT METHOD</Text>
            <SegmentedControl
              options={[
                { value: 'equal', label: 'Equal Split' },
                { value: 'exact', label: 'Exact Amounts' },
              ]}
              value={splitMode}
              onChange={setSplitMode}
            />
          </View>

          {splitMode === 'equal' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                SPLIT BETWEEN ({selectedIds.length})
              </Text>
              <View style={styles.card}>
                {participants.map((person, index) => {
                  const checked = selectedIds.includes(person.id);
                  const equalShare =
                    checked && totalPaise > 0
                      ? fromPaise(totalPaise) / Math.max(1, selectedIds.length)
                      : null;

                  return (
                    <Pressable
                      key={person.id}
                      onPress={() => toggleParticipant(person.id)}
                      style={[
                        styles.splitRow,
                        index < participants.length - 1 && styles.inputDivider,
                      ]}
                    >
                      <Ionicons
                        name={checked ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={
                          checked
                            ? AppTheme.colors.brand
                            : AppTheme.colors.textSecondary
                        }
                      />
                      <Text style={styles.splitName}>
                        {person.isCurrentUser ? `${person.name} (You)` : person.name}
                      </Text>
                      {equalShare !== null ? (
                        <Text style={styles.sharePreview}>
                          {formatINR(equalShare)}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>EXACT SPLIT AMOUNTS</Text>
              <View style={styles.card}>
                {participants.map((person, index) => (
                  <View
                    key={person.id}
                    style={[
                      styles.exactRow,
                      index < participants.length - 1 && styles.inputDivider,
                    ]}
                  >
                    <Text style={styles.splitName}>
                      {person.isCurrentUser ? `${person.name} (You)` : person.name}
                    </Text>
                    <Text style={styles.exactCurrency}>₹</Text>
                    <TextInput
                      value={exactAmounts[person.id] ?? ''}
                      onChangeText={(txt) =>
                        setExactAmounts((prev) => ({ ...prev, [person.id]: txt }))
                      }
                      placeholder="0.00"
                      placeholderTextColor={AppTheme.colors.textTertiary}
                      keyboardType="decimal-pad"
                      textAlign="right"
                      style={styles.exactInput}
                    />
                  </View>
                ))}
              </View>

              {exactRemainingPaise === 0 && totalPaise > 0 ? (
                <Text
                  style={[
                    styles.footerText,
                    { color: AppTheme.colors.owedPositive },
                  ]}
                >
                  Splits match total exactly.
                </Text>
              ) : (
                <Text
                  style={[
                    styles.footerText,
                    {
                      color:
                        parseAmount(amountText) <= 0
                          ? AppTheme.colors.textSecondary
                          : AppTheme.colors.owedNegative,
                    },
                  ]}
                >
                  Remaining to allocate: {formatINR(fromPaise(exactRemainingPaise))}
                </Text>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isSubmitting} message="Saving expense..." />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 18,
  },
  errorBox: {
    backgroundColor: withAlpha(AppTheme.colors.owedNegative, 0.14),
    borderWidth: 1,
    borderColor: withAlpha(AppTheme.colors.owedNegative, 0.3),
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    color: AppTheme.colors.owedNegative,
  },
  groupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  groupBannerText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.brand,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
    paddingHorizontal: 4,
    letterSpacing: 0.4,
  },
  card: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    overflow: 'hidden',
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: AppTheme.colors.textPrimary,
  },
  inputDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: '700',
    color: AppTheme.colors.textSecondary,
  },
  amountInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
    padding: 0,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  splitName: {
    flex: 1,
    fontSize: 15,
    color: AppTheme.colors.textPrimary,
  },
  sharePreview: {
    fontSize: 13,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
  },
  exactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 6,
  },
  exactCurrency: {
    fontSize: 15,
    color: AppTheme.colors.textSecondary,
  },
  exactInput: {
    width: 96,
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
    paddingVertical: 2,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 4,
  },
});
