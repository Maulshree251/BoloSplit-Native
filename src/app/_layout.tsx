import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import * as Linking from 'expo-linking';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppDataProvider, useAppData } from '@/context/AppDataContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AppTheme } from '@/theme/appTheme';

const BoloDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: AppTheme.colors.brand,
    background: AppTheme.colors.background,
    card: AppTheme.colors.surface,
    text: AppTheme.colors.textPrimary,
    border: AppTheme.colors.border,
    notification: AppTheme.colors.brand,
  },
};

function isVoiceDeepLink(url: string | null): boolean {
  if (!url) return false;
  const parsed = Linking.parse(url);
  const target = `${parsed.hostname ?? ''}/${parsed.path ?? ''}`.toLowerCase();
  return parsed.scheme?.toLowerCase() === 'bolosplit' && target.includes('voice');
}

function RootNavigator() {
  const { isAuthenticated, isRestoring } = useAuth();
  const { queueVoiceDeepLink } = useAppData();

  useEffect(() => {
    // Queue bolosplit://voice links received while signed out so login opens voice immediately.
    void Linking.getInitialURL().then((url) => {
      if (!isAuthenticated && isVoiceDeepLink(url)) {
        queueVoiceDeepLink();
      }
    });

    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (!isAuthenticated && isVoiceDeepLink(url)) {
        queueVoiceDeepLink();
      }
    });

    return () => subscription.remove();
  }, [isAuthenticated, queueVoiceDeepLink]);

  if (isRestoring) {
    return (
      <View style={styles.splashContainer}>
        <ActivityIndicator size="large" color={AppTheme.colors.brand} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: AppTheme.colors.background },
      }}
    >
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>

      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={BoloDarkTheme}>
      <StatusBar style="light" />
      <AuthProvider>
        <AppDataProvider>
          <RootNavigator />
        </AppDataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
