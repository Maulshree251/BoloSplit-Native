import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FilterChipStrip } from '@/components/FilterChipStrip';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import {
  AppTheme,
  EXPENSE_CATEGORIES,
  formatCategoryLabel,
  getCategoryVisual,
  withAlpha,
} from '@/theme/appTheme';
import { parseAmount } from '@/utils/currency';
import { formatDateOnly } from '@/utils/date';

type DateChoice = 'keep' | 'today' | 'yesterday';

/**
 * Modal form for PATCH /expenses/{id} (changing amount auto-rebalances equal splits),
 * matching iOS EditExpenseSheet.
 */
export default function EditExpenseModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id: string;
    description?: string;
    amount?: string;
    category?: string;
    expenseDate?: string;
  }>();

  const { refreshAllFeeds } = useAppData();

  const [description, setDescription] = useState(params.description ?? '');
  const [amountText, setAmountText] = useState(() => {
    const num = parseAmount(params.amount ?? '0');
    return num > 0 ? num.toFixed(2) : '';
  });
  const [category, setCategory] = useState(
    (params.category ?? 'general').toLowerCase()
  );
  const [dateChoice, setDateChoice] = useState<DateChoice>('keep');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedAmount = parseAmount(amountText);
  const isValid =
    Boolean(params.id) && description.trim().length > 0 && parsedAmount > 0;

  const handleSave = async () => {
    if (!isValid || isSaving) return;

    let nextDate: string | null = null;
    if (dateChoice === 'today') {
      nextDate = new Date().toISOString();
    } else if (dateChoice === 'yesterday') {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      nextDate = d.toISOString();
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      await ledgerService.updateExpense(params.id, {
        description: description.trim(),
        amount: parsedAmount.toFixed(2),
        category,
        expense_date: nextDate ?? undefined,
      });
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update expense.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Edit Expense"
        confirmDisabled={!isValid || isSaving}
        onCancel={() => router.back()}
        onConfirm={() => void handleSave()}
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

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>UPDATE EXPENSE</Text>
            <View style={styles.card}>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Description"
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
            <Text style={styles.footerText}>
              Changing the amount automatically rebalances equal splits across participants.
            </Text>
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
                {
                  id: 'keep',
                  label: params.expenseDate
                    ? `Keep (${formatDateOnly(params.expenseDate)})`
                    : 'Keep Original',
                  icon: 'calendar-outline',
                },
                { id: 'today', label: 'Today', icon: 'calendar-outline' },
                { id: 'yesterday', label: 'Yesterday', icon: 'calendar-outline' },
              ]}
              selectedId={dateChoice}
              onSelect={(id) => setDateChoice(id as DateChoice)}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isSaving} message="Updating expense..." />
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
  footerText: {
    fontSize: 12,
    lineHeight: 17,
    color: AppTheme.colors.textTertiary,
    paddingHorizontal: 4,
  },
});
