import React from 'react';
import { Stack } from 'expo-router';
import { AppTheme } from '@/theme/appTheme';

export default function AuthenticatedAppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: {
          backgroundColor: AppTheme.colors.background,
        },
        headerShadowVisible: false,
        headerTintColor: AppTheme.colors.textPrimary,
        headerTitleStyle: {
          fontWeight: '700',
        },
        contentStyle: { backgroundColor: AppTheme.colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="friend/[id]"
        options={{
          headerShown: true,
          title: 'Friend',
        }}
      />
      <Stack.Screen
        name="group/[id]"
        options={{
          headerShown: true,
          title: 'Group',
        }}
      />
      <Stack.Screen
        name="expense/[id]"
        options={{
          headerShown: true,
          title: 'Expense Details',
        }}
      />
      <Stack.Screen
        name="friend-aliases"
        options={{
          headerShown: true,
          title: 'Nicknames & Aliases',
        }}
      />
      <Stack.Screen
        name="add-friend"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="settle-up"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="create-or-join-group"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="add-group-member"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="manual-expense"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="edit-expense"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="add-self-expense"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="edit-self-expense"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="edit-friend-alias"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="voice"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
    </Stack>
  );
}
