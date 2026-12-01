import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BoloPressable } from '@/components/BoloPressable';
import { AppTheme, withAlpha } from '@/theme/appTheme';

/**
 * Placeholder modal for the Siri-style Bolo Voice overlay (expanded in Step 7).
 */
export default function VoiceModalScreen() {
  const router = useRouter();
  const { groupName } = useLocalSearchParams<{ groupId?: string; groupName?: string }>();
  const [pulseAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const ringScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.18],
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.badge}>
          <Ionicons
            name={groupName ? 'people' : 'sparkles'}
            size={14}
            color={AppTheme.colors.brand}
          />
          <Text style={styles.badgeText}>{groupName || 'BoloSplit AI'}</Text>
        </View>

        <BoloPressable
          onPress={() => router.back()}
          haptic="light"
          accessibilityLabel="Close voice overlay"
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={18} color={AppTheme.colors.textSecondary} />
        </BoloPressable>
      </View>

      <View style={styles.center}>
        <View style={styles.orbWrap}>
          <Animated.View
            style={[styles.orbHalo, { transform: [{ scale: ringScale }] }]}
          />
          <LinearGradient
            colors={AppTheme.gradients.voiceCore}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.orbCore}
          >
            <Ionicons name="mic" size={34} color="#FFFFFF" />
          </LinearGradient>
        </View>

        <Text style={styles.title}>Bolo Voice Overlay Ready</Text>
        <Text style={styles.subtitle}>
          Step 7 will wire live 16 kHz .m4a recording via expo-audio, reactive 7-bar waveforms, Hinglish/English AI upload, and expo-speech confirmations.
        </Text>
      </View>

      <BoloPressable onPress={() => router.back()} haptic="light">
        <LinearGradient
          colors={AppTheme.gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.doneBtn}
        >
          <Text style={styles.doneText}>Close</Text>
        </LinearGradient>
      </BoloPressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#111114',
    padding: 22,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: AppTheme.colors.brand,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppTheme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 12,
  },
  orbWrap: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbHalo: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.18),
    borderWidth: 2,
    borderColor: withAlpha(AppTheme.colors.brand, 0.45),
  },
  orbCore: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: AppTheme.colors.textSecondary,
    textAlign: 'center',
  },
  doneBtn: {
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
  },
  doneText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
