import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import { BoloPressable } from '@/components/BoloPressable';
import { FilterChipStrip } from '@/components/FilterChipStrip';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, getCategoryChipOptions, withAlpha } from '@/theme/appTheme';
import { parseAmount } from '@/utils/currency';
import { formatDateOnly } from '@/utils/date';

type DateChoice = 'keep' | 'today' | 'yesterday';

/**
 * Modal form to update or confirm-delete a solo expense via /expenses/self/{id},
 * matching iOS EditSelfExpenseSheet (including PR #7 delete confirmation).
 */
export default function EditSelfExpenseModal() {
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
    return num > 0 ? String(num) : '';
  });
  const [category, setCategory] = useState(
    (params.category ?? 'general').toLowerCase()
  );
  const [dateChoice, setDateChoice] = useState<DateChoice>('keep');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedAmount = parseAmount(amountText);
  const isValid =
    Boolean(params.id) && description.trim().length > 0 && parsedAmount > 0;

  const handleSave = async () => {
    if (!isValid || isSubmitting) return;

    let nextDate: string | undefined;
    if (dateChoice === 'today') {
      nextDate = new Date().toISOString();
    } else if (dateChoice === 'yesterday') {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      nextDate = d.toISOString();
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await ledgerService.updateSelfExpense(params.id, {
        description: description.trim(),
        amount: parsedAmount.toFixed(2),
        category,
        expense_date: nextDate,
      });
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update solo expense.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = () => {
    if (!params.id || isSubmitting) return;
    Alert.alert(
      'Delete this expense?',
      `Are you sure you want to delete "${description || 'this expense'}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Expense',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsSubmitting(true);
              setErrorMessage(null);
              try {
                await ledgerService.deleteSelfExpense(params.id);
                await refreshAllFeeds();
                void Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                router.back();
              } catch (error) {
                setErrorMessage(
                  error instanceof Error
                    ? error.message
                    : 'Failed to delete expense.'
                );
              } finally {
                setIsSubmitting(false);
              }
            })();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Edit Solo Expense"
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
                placeholder="Description"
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

          <BoloPressable
            onPress={confirmDelete}
            disabled={isSubmitting}
            haptic="medium"
          >
            <View style={styles.deleteCard}>
              <Ionicons name="trash" size={16} color={AppTheme.colors.danger} />
              <Text style={styles.deleteText}>Delete Solo Expense</Text>
            </View>
          </BoloPressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isSubmitting} message="Saving..." />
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
  deleteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: withAlpha(AppTheme.colors.danger, 0.25),
    paddingVertical: 14,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '700',
    color: AppTheme.colors.danger,
  },
});
