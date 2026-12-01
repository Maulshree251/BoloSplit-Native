import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { EmptyStateView } from '@/components/EmptyStateView';
import { AppTheme } from '@/theme/appTheme';

export default function SelfTabScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <View style={styles.card}>
        <EmptyStateView
          icon="person"
          title="Self Ledger Coming in Step 6"
          subtitle="Track solo personal expenses with monthly totals, category breakdown bars, and category filter chips."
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
