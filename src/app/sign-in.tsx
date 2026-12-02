import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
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
import { LinearGradient } from 'expo-linear-gradient';
import { AppConfig } from '@/config/appConfig';
import { useAuth } from '@/context/AuthContext';
import { AppTheme, withAlpha } from '@/theme/appTheme';

function getDisplayHost(urlString: string): string {
  try {
    return new URL(urlString).host || urlString;
  } catch {
    return urlString;
  }
}

export default function SignInScreen() {
  const {
    devEmailInput,
    setDevEmailInput,
    isLoading,
    errorMessage,
    signInWithGoogle,
    signInWithDevEmail,
  } = useAuth();

  const [showDevLogin, setShowDevLogin] = useState(false);

  const [breatheAnim] = useState(() => new Animated.Value(0));
  const [entranceAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(entranceAnim, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breatheAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(breatheAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [breatheAnim, entranceAnim]);

  const outerScale = breatheAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1.12],
  });
  const outerOpacity = breatheAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 0.42],
  });
  const midScale = breatheAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1.06],
  });
  const slideY = entranceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });

  const handleGooglePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    void signInWithGoogle();
  };

  const handleDevLoginPress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void signInWithDevEmail();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.spacer} />

          {/* Brand Header */}
          <Animated.View
            style={[
              styles.heroSection,
              { opacity: entranceAnim, transform: [{ translateY: slideY }] },
            ]}
          >
            <View style={styles.orbWrapper}>
              <Animated.View
                style={[
                  styles.orbOuter,
                  { opacity: outerOpacity, transform: [{ scale: outerScale }] },
                ]}
              />
              <Animated.View
                style={[styles.orbRing, { transform: [{ scale: midScale }] }]}
              />
              <LinearGradient
                colors={AppTheme.gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.orbCore}
              >
                <Ionicons name="mic" size={38} color="#FFFFFF" />
              </LinearGradient>
            </View>

            <Text style={styles.title}>BoloSplit</Text>
            <Text style={styles.subtitle}>
              {'Just speak your expenses.\nSimple splits, zero friction.'}
            </Text>
          </Animated.View>

          <View style={styles.spacer} />

          {/* Error Banner */}
          {errorMessage ? (
            <View style={styles.errorBanner}>
              <Ionicons
                name="alert-circle"
                size={18}
                color={AppTheme.colors.warning}
                style={styles.errorIcon}
              />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Auth Actions */}
          <Animated.View
            style={[
              styles.actionsSection,
              { opacity: entranceAnim, transform: [{ translateY: slideY }] },
            ]}
          >
            <Pressable
              onPress={handleGooglePress}
              disabled={isLoading}
              style={({ pressed }) => [
                styles.googleButtonWrap,
                pressed && styles.pressedScale,
                isLoading && styles.disabledOpacity,
              ]}
            >
              <LinearGradient
                colors={AppTheme.gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.googleButton}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Ionicons name="logo-google" size={20} color="#FFFFFF" />
                )}
                <Text style={styles.googleButtonText}>
                  {isLoading ? 'Signing in...' : 'Continue with Google'}
                </Text>
              </LinearGradient>
            </Pressable>

            {__DEV__ ? (
              <View style={styles.devContainer}>
                <Pressable
                  onPress={() => setShowDevLogin((prev) => !prev)}
                  style={styles.devDisclosureHeader}
                >
                  <Text style={styles.devDisclosureText}>
                    Developer Quick Sign-In (X-User-Email)
                  </Text>
                  <Ionicons
                    name={showDevLogin ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={AppTheme.colors.textSecondary}
                  />
                </Pressable>

                {showDevLogin ? (
                  <View style={styles.devCard}>
                    {AppConfig.baseURL === AppConfig.productionBaseURL ? (
                      <Text style={styles.devHintText}>
                        Note: {getDisplayHost(AppConfig.baseURL)} requires Google Sign-In (Development Build). Dev Email only works with a local backend (EXPO_PUBLIC_API_BASE_URL).
                      </Text>
                    ) : null}
                    <TextInput
                      value={devEmailInput}
                      onChangeText={setDevEmailInput}
                      placeholder="testuser@example.com"
                      placeholderTextColor={AppTheme.colors.textTertiary}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      returnKeyType="go"
                      onSubmitEditing={handleDevLoginPress}
                      style={styles.emailInput}
                    />
                    <Pressable
                      onPress={handleDevLoginPress}
                      disabled={isLoading}
                      style={({ pressed }) => [
                        styles.devButton,
                        pressed && styles.pressedScale,
                        isLoading && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={styles.devButtonText}>Sign In with Dev Email</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}
          </Animated.View>

          <Text style={styles.footerText}>
            Connected to {getDisplayHost(AppConfig.baseURL)}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  spacer: {
    flex: 1,
    minHeight: 24,
  },
  heroSection: {
    alignItems: 'center',
    gap: 14,
  },
  orbWrapper: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  orbOuter: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
  },
  orbRing: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1.5,
    borderColor: withAlpha(AppTheme.colors.brand, 0.28),
  },
  orbCore: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: AppTheme.colors.brand,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: AppTheme.colors.textSecondary,
    textAlign: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: withAlpha(AppTheme.colors.warning, 0.14),
    borderColor: withAlpha(AppTheme.colors.warning, 0.28),
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorIcon: {
    marginRight: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: AppTheme.colors.textPrimary,
  },
  actionsSection: {
    gap: 14,
    marginBottom: 18,
  },
  googleButtonWrap: {
    borderRadius: 16,
    shadowColor: AppTheme.colors.brand,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
    elevation: 8,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 15,
    borderRadius: 16,
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  devContainer: {
    marginTop: 4,
  },
  devDisclosureHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  devDisclosureText: {
    fontSize: 13,
    color: AppTheme.colors.textSecondary,
    fontWeight: '500',
  },
  devCard: {
    gap: 10,
    paddingTop: 6,
  },
  devHintText: {
    fontSize: 12,
    lineHeight: 17,
    color: AppTheme.colors.warning,
  },
  emailInput: {
    backgroundColor: AppTheme.colors.surface,
    borderColor: AppTheme.colors.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: AppTheme.colors.textPrimary,
    fontSize: 15,
  },
  devButton: {
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
    borderColor: withAlpha(AppTheme.colors.brand, 0.35),
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  devButtonText: {
    color: AppTheme.colors.brand,
    fontSize: 14,
    fontWeight: '600',
  },
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    color: AppTheme.colors.textTertiary,
  },
  pressedScale: {
    transform: [{ scale: 0.97 }],
    opacity: 0.92,
  },
  disabledOpacity: {
    opacity: 0.6,
  },
});
