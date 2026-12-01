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
import { useRouter } from 'expo-router';
import { FilterChipStrip } from '@/components/FilterChipStrip';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, getCategoryChipOptions, withAlpha } from '@/theme/appTheme';
import { parseAmount } from '@/utils/currency';

/**
 * Modal form to create a strictly solo/personal expense via POST /expenses/self.
 */
export default function AddSelfExpenseModal() {
  const router = useRouter();
  const { refreshAllFeeds } = useAppData();

  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [category, setCategory] = useState('general');
  const [dateOffsetDays, setDateOffsetDays] = useState<0 | 1>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedAmount = parseAmount(amountText);
  const isValid = description.trim().length > 0 && parsedAmount > 0;

  const handleSave = async () => {
    if (!isValid || isSubmitting) return;

    const expenseDate = new Date();
    if (dateOffsetDays === 1) {
      expenseDate.setDate(expenseDate.getDate() - 1);
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await ledgerService.createSelfExpense({
        description: description.trim(),
        amount: parsedAmount.toFixed(2),
        currency: 'INR',
        category,
        expense_date: expenseDate.toISOString(),
      });
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to save solo expense.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Add Solo Expense"
        confirmDisabled={!isValid || isSubmitting}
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
            <Text style={styles.sectionTitle}>EXPENSE DETAILS</Text>
            <View style={styles.card}>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Description (e.g. Petrol, Coffee)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                style={[styles.input, styles.inputDivider]}
              />
              <View style={styles.amountRow}>
                <Text style={styles.currencySymbol}>₹</Text>
                <TextInput
                  value={amountText}
                  onChangeText={setAmountText}
                  placeholder="Amount"
                  placeholderTextColor={AppTheme.colors.textTertiary}
                  keyboardType="decimal-pad"
                  style={styles.amountInput}
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>CATEGORY</Text>
            <FilterChipStrip
              options={getCategoryChipOptions()}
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

          <View style={styles.card}>
            <Text style={styles.infoText}>
              Saved 100% under Self — no friends or groups will be charged.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isSubmitting} message="Saving solo expense..." />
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
  infoText: {
    padding: 14,
    fontSize: 13,
    color: AppTheme.colors.textSecondary,
  },
});
