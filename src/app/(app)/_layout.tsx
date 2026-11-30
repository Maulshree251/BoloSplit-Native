import React from 'react';
import { Stack } from 'expo-router';
import { AppTheme } from '@/theme/appTheme';

export default function AuthenticatedAppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: AppTheme.colors.background },
      }}
    />
  );
}
