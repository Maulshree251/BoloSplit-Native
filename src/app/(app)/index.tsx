import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppConfig } from '@/config/appConfig';
import { useAuth } from '@/context/AuthContext';
import { AppTheme, getBalanceColor, withAlpha } from '@/theme/appTheme';
import { formatINR, parseAmount } from '@/utils/currency';

/**
 * Step 2 verification screen confirming Dev Quick Login and live /balances connectivity.
 * Step 3 expands `(app)` into the 5-tab Splitwise shell + floating Bolo trigger.
 */
export default function AuthenticatedHomePreviewScreen() {
  const {
    user,
    balanceSummary,
    isVerifyingBackend,
    verificationError,
    verifyAuthenticatedSession,
    signOut,
  } = useAuth();

  const netTotal = parseAmount(balanceSummary?.net_total);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.screenTitle}>BoloSplit Connected</Text>
        <Text style={styles.screenSubtitle}>
          Step 2 Auth & API Client Verification
        </Text>

        {/* Signed-In Profile Card */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user?.displayName ?? 'User'}</Text>
              <Text style={styles.userEmail}>{user?.email ?? ''}</Text>
            </View>
            <View style={styles.modeBadge}>
              <Text style={styles.modeBadgeText}>
                {user?.isDevMode ? 'DEV AUTH' : 'FIREBASE'}
              </Text>
            </View>
          </View>
          <Text style={styles.hostHint}>Backend: {AppConfig.baseURL}</Text>
        </View>

        {/* Live GET /balances Verification */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>GET /balances Check</Text>
            <Pressable
              onPress={() => void verifyAuthenticatedSession()}
              disabled={isVerifyingBackend}
              style={styles.retryChip}
            >
              <Ionicons name="refresh" size={14} color={AppTheme.colors.brand} />
              <Text style={styles.retryChipText}>Refresh</Text>
            </Pressable>
          </View>

          {isVerifyingBackend ? (
            <View style={styles.centerRow}>
              <ActivityIndicator color={AppTheme.colors.brand} />
              <Text style={styles.statusText}>
                Contacting backend (Render cold starts can take up to 50s)...
              </Text>
            </View>
          ) : verificationError ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color={AppTheme.colors.owedNegative} />
              <Text style={styles.errorText}>{verificationError}</Text>
            </View>
          ) : balanceSummary ? (
            <View style={styles.balanceGrid}>
              <View style={styles.statusPill}>
                <Ionicons name="checkmark-circle" size={16} color={AppTheme.colors.owedPositive} />
                <Text style={styles.statusSuccessText}>Authenticated session verified</Text>
              </View>

              <Text style={[styles.netText, { color: getBalanceColor(netTotal) }]}>
                Net Position: {formatINR(netTotal)}
              </Text>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>Owed to you</Text>
                  <Text style={[styles.metricValue, { color: AppTheme.colors.owedPositive }]}>
                    {formatINR(balanceSummary.total_owed_to_you)}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>You owe</Text>
                  <Text style={[styles.metricValue, { color: AppTheme.colors.owedNegative }]}>
                    {formatINR(balanceSummary.total_you_owe)}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <Text style={styles.statusText}>Tap Refresh to verify backend balances.</Text>
          )}
        </View>

        <View style={styles.nextStepBanner}>
          <Text style={styles.nextStepTitle}>Next: Step 3</Text>
          <Text style={styles.nextStepBody}>
            Step 3 will replace this verification card with the 5-tab Expo Router shell
            (Friends, Groups, Self, Activity, Account), shared cards/skeletons, and the
            floating Bolo mic button.
          </Text>
        </View>

        <Pressable
          onPress={() => void signOut()}
          style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}
        >
          <Ionicons name="log-out-outline" size={18} color={AppTheme.colors.danger} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  container: {
    padding: 20,
    gap: 16,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  screenSubtitle: {
    fontSize: 14,
    color: AppTheme.colors.textSecondary,
    marginTop: -10,
  },
  card: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  userEmail: {
    fontSize: 13,
    color: AppTheme.colors.textSecondary,
  },
  modeBadge: {
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.16),
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: AppTheme.colors.brand,
  },
  hostHint: {
    fontSize: 12,
    color: AppTheme.colors.textTertiary,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  retryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  retryChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.brand,
  },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    flex: 1,
    fontSize: 13,
    color: AppTheme.colors.textSecondary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: withAlpha(AppTheme.colors.owedNegative, 0.14),
    padding: 10,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: AppTheme.colors.textPrimary,
  },
  balanceGrid: {
    gap: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusSuccessText: {
    fontSize: 13,
    fontWeight: '600',
    color: AppTheme.colors.owedPositive,
  },
  netText: {
    fontSize: 20,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metricBox: {
    flex: 1,
    backgroundColor: AppTheme.colors.surfaceElevated,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  nextStepBanner: {
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.08),
    borderColor: withAlpha(AppTheme.colors.brand, 0.2),
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  nextStepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: AppTheme.colors.brand,
  },
  nextStepBody: {
    fontSize: 13,
    lineHeight: 19,
    color: AppTheme.colors.textSecondary,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppTheme.colors.surface,
    borderColor: withAlpha(AppTheme.colors.danger, 0.3),
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.danger,
  },
  pressed: {
    opacity: 0.75,
  },
});
