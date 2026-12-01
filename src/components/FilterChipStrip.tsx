import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, type IoniconName } from '@/theme/appTheme';
import { BoloPressable } from './BoloPressable';

export interface FilterChipOption {
  id: string;
  label: string;
  subLabel?: string;
  icon?: IoniconName;
  iconColor?: string;
}

interface FilterChipStripProps {
  options: FilterChipOption[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/**
 * Horizontal filter pill bar matching Friends, Self, and Activity filter chips on iOS.
 */
export function FilterChipStrip({
  options,
  selectedId,
  onSelect,
}: FilterChipStripProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {options.map((option) => {
        const isSelected = option.id === selectedId;
        return (
          <BoloPressable
            key={option.id}
            pressScale={0.95}
            haptic="light"
            onPress={() => onSelect(option.id)}
          >
            {isSelected ? (
              <LinearGradient
                colors={AppTheme.gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.pill}
              >
                <ChipInner option={option} isSelected />
              </LinearGradient>
            ) : (
              <View style={[styles.pill, styles.pillUnselected]}>
                <ChipInner option={option} isSelected={false} />
              </View>
            )}
          </BoloPressable>
        );
      })}
    </ScrollView>
  );
}

function ChipInner({
  option,
  isSelected,
}: {
  option: FilterChipOption;
  isSelected: boolean;
}) {
  return (
    <View style={styles.innerRow}>
      {option.icon ? (
        <Ionicons
          name={option.icon}
          size={13}
          color={isSelected ? '#FFFFFF' : option.iconColor ?? AppTheme.colors.brand}
        />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: isSelected ? '#FFFFFF' : AppTheme.colors.textPrimary },
        ]}
      >
        {option.label}
      </Text>
      {option.subLabel ? (
        <Text
          style={[
            styles.subLabel,
            { color: isSelected ? 'rgba(255,255,255,0.88)' : AppTheme.colors.textSecondary },
          ]}
        >
          {option.subLabel}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pillUnselected: {
    backgroundColor: AppTheme.colors.surface,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
});
