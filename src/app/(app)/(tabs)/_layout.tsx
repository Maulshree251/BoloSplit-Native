import React, { useEffect } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Tabs, useRouter } from 'expo-router';
import { FloatingBoloButton } from '@/components/FloatingBoloButton';
import { useAppData } from '@/context/AppDataContext';
import { AppTheme, type IoniconName } from '@/theme/appTheme';

function renderTabIcon(
  focusedName: IoniconName,
  outlineName: IoniconName,
  size: number
) {
  return function TabBarIcon({
    color,
    focused,
  }: {
    color: ColorValue;
    focused: boolean;
  }) {
    const resolvedColor =
      typeof color === 'string'
        ? color
        : focused
          ? AppTheme.colors.brand
          : AppTheme.colors.settledNeutral;
    return (
      <Ionicons
        name={focused ? focusedName : outlineName}
        size={size}
        color={resolvedColor}
      />
    );
  };
}

export default function MainTabsLayout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { pendingVoiceDeepLink, consumePendingVoiceDeepLink } = useAppData();

  useEffect(() => {
    if (!pendingVoiceDeepLink) return;
    // Defer clearing state to a microtask so React Compiler's effect check stays clean.
    const timer = setTimeout(() => {
      consumePendingVoiceDeepLink();
      router.push('/voice');
    }, 0);
    return () => clearTimeout(timer);
  }, [pendingVoiceDeepLink, consumePendingVoiceDeepLink, router]);

  const tabBarHeight = 58 + insets.bottom;

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: true,
          headerStyle: {
            backgroundColor: AppTheme.colors.background,
          },
          headerShadowVisible: false,
          headerTintColor: AppTheme.colors.textPrimary,
          headerTitleStyle: {
            fontSize: 20,
            fontWeight: '700',
          },
          tabBarActiveTintColor: AppTheme.colors.brand,
          tabBarInactiveTintColor: AppTheme.colors.settledNeutral,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
          },
          tabBarStyle: {
            backgroundColor: '#121214',
            borderTopColor: AppTheme.colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            height: tabBarHeight,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom, 6),
          },
        }}
        screenListeners={{
          tabPress: () => {
            void Haptics.selectionAsync();
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Friends',
            tabBarIcon: renderTabIcon('people', 'people-outline', 23),
          }}
        />
        <Tabs.Screen
          name="groups"
          options={{
            title: 'Groups',
            tabBarIcon: renderTabIcon('people-circle', 'people-circle-outline', 24),
          }}
        />
        <Tabs.Screen
          name="self"
          options={{
            title: 'Self',
            tabBarIcon: renderTabIcon('person', 'person-outline', 22),
          }}
        />
        <Tabs.Screen
          name="activity"
          options={{
            title: 'Activity',
            tabBarIcon: renderTabIcon('receipt', 'receipt-outline', 22),
          }}
        />
        <Tabs.Screen
          name="account"
          options={{
            title: 'Account',
            tabBarIcon: renderTabIcon('person-circle', 'person-circle-outline', 24),
          }}
        />
      </Tabs>

      <FloatingBoloButton
        bottomOffset={tabBarHeight + 14}
        onPress={() => router.push('/voice')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
});
