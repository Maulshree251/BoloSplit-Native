import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { EmptyStateView } from '@/components/EmptyStateView';
import { AppTheme } from '@/theme/appTheme';

export default function GroupsTabScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <View style={styles.card}>
        <EmptyStateView
          icon="people-circle"
          title="Groups Coming in Step 5"
          subtitle="Create trip or flatmate groups, share 6-character invite codes, add members, and split manual or voice bills."
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 96,
  },
  card: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
  },
});
