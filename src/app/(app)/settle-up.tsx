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
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FilterChipStrip } from '@/components/FilterChipStrip';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import { PAYMENT_METHODS, type PaymentMethod } from '@/types/models';
import { formatINR, parseAmount } from '@/utils/currency';

/**
 * Splitwise-style Settle Up modal supporting UPI/GPay/PhonePe/Cash & UTR ref,
 * matching iOS SettleUpSheet & SettleUpViewModel.
 */
export default function SettleUpModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    friendId: string;
    friendName?: string;
    netBalance?: string;
    groupId?: string;
  }>();

  const friendId = params.friendId;
  const friendName = params.friendName || 'Friend';
  const netBalance = parseAmount(params.netBalance ?? '0');
  const groupId = params.groupId || null;

  const { refreshAllFeeds } = useAppData();

  const [amountText, setAmountText] = useState(() =>
    netBalance < 0 ? Math.abs(netBalance).toFixed(2) : ''
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');
  const [dateOffsetDays, setDateOffsetDays] = useState<0 | 1>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedAmount = parseAmount(amountText);
  const isValid = Boolean(friendId) && parsedAmount > 0;

  const selectedPaymentLabel =
    PAYMENT_METHODS.find((m) => m.value === paymentMethod)?.label ?? paymentMethod;

  const handleSubmit = async () => {
    if (!isValid || isSubmitting) return;

    const settlementDate = new Date();
    if (dateOffsetDays === 1) {
      settlementDate.setDate(settlementDate.getDate() - 1);
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await ledgerService.createSettlement({
        payee_id: friendId,
        amount: parsedAmount.toFixed(2),
        currency: 'INR',
        group_id: groupId,
        payment_method: paymentMethod,
        transaction_reference: transactionReference.trim() || null,
        notes: notes.trim() || `Paid via ${selectedPaymentLabel}`,
        settlement_date: settlementDate.toISOString(),
      });
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to record settlement.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Settle Up"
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

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PAYMENT AMOUNT</Text>
            <View style={styles.card}>
              <View style={styles.flowRow}>
                <View style={styles.partyBadge}>
                  <UserAvatarBadge name="You" size={34} />
                  <Text style={styles.partyName}>You</Text>
                </View>

                <Ionicons
                  name="arrow-forward-circle"
                  size={20}
                  color={AppTheme.colors.brand}
                />

                <View style={styles.partyBadge}>
                  <UserAvatarBadge
                    name={friendName}
                    size={34}
                    ringColor={AppTheme.colors.owedPositive}
                  />
                  <Text style={styles.partyName} numberOfLines={1}>
                    {friendName}
                  </Text>
                </View>
              </View>

              <View style={styles.amountInputRow}>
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

            {netBalance < 0 ? (
              <Text style={styles.footerText}>
                You currently owe {friendName} {formatINR(Math.abs(netBalance))}.
              </Text>
            ) : netBalance > 0 ? (
              <Text style={styles.footerText}>
                Note: {friendName} currently owes you {formatINR(netBalance)}. Recording this will log a payment from you to {friendName}.
              </Text>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PAYMENT METHOD</Text>
            <FilterChipStrip
              options={PAYMENT_METHODS.map((m) => ({
                id: m.value,
                label: m.label,
              }))}
              selectedId={paymentMethod}
              onSelect={(id) => setPaymentMethod(id as PaymentMethod)}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>DETAILS</Text>
            <View style={styles.card}>
              <TextInput
                value={transactionReference}
                onChangeText={setTransactionReference}
                placeholder="UTR / UPI Reference (optional)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, styles.inputDivider]}
              />
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Note (optional)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                style={styles.input}
              />
            </View>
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
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isSubmitting} message="Recording payment..." />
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
    gap: 20,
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
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
  partyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: 130,
  },
  partyName: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: '700',
    color: AppTheme.colors.textSecondary,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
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
});
