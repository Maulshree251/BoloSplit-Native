import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import { WAVEFORM_MULTIPLIERS, computeWaveformBarHeight } from '@/utils/voice';

interface VoiceOrbProps {
  audioLevel: number;
  isProcessing: boolean;
}

/**
 * Audio-reactive dual counter-rotating Siri-inspired orb with sonar ripple.
 */
export function VoiceOrb({ audioLevel, isProcessing }: VoiceOrbProps) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [primarySpin] = useState(() => new Animated.Value(0));
  const [secondarySpin] = useState(() => new Animated.Value(0));
  const [sonarAnim] = useState(() => new Animated.Value(0));
  const [levelAnim] = useState(() => new Animated.Value(0.08));

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(enabled)
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    const clamped = Math.min(Math.max(audioLevel, 0), 1);
    if (reduceMotion) {
      levelAnim.setValue(clamped);
      return;
    }
    Animated.spring(levelAnim, {
      toValue: clamped,
      damping: 14,
      stiffness: 180,
      useNativeDriver: true,
    }).start();
  }, [audioLevel, levelAnim, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) {
      primarySpin.setValue(0);
      secondarySpin.setValue(0);
      return;
    }

    primarySpin.setValue(0);
    secondarySpin.setValue(0);

    const primaryLoop = Animated.loop(
      Animated.timing(primarySpin, {
        toValue: 1,
        duration: isProcessing ? 1600 : 5500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const secondaryLoop = Animated.loop(
      Animated.timing(secondarySpin, {
        toValue: 1,
        duration: isProcessing ? 2200 : 8000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    primaryLoop.start();
    secondaryLoop.start();

    return () => {
      primaryLoop.stop();
      secondaryLoop.stop();
    };
  }, [isProcessing, primarySpin, reduceMotion, secondarySpin]);

  useEffect(() => {
    if (isProcessing || reduceMotion) {
      sonarAnim.setValue(0);
      return;
    }

    sonarAnim.setValue(0);
    const sonarLoop = Animated.loop(
      Animated.timing(sonarAnim, {
        toValue: 1,
        duration: 1900,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    sonarLoop.start();
    return () => sonarLoop.stop();
  }, [isProcessing, reduceMotion, sonarAnim]);

  const primaryRotate = primarySpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const secondaryRotate = secondarySpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });
  const auraScale = levelAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.88, 1.32],
  });
  const outerRingScale = levelAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.2],
  });
  const innerRingScale = levelAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.17],
  });
  const coreScale = levelAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.1],
  });
  const sonarScale = sonarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.65],
  });
  const sonarOpacity = sonarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.38, 0],
  });

  const frameSize = isProcessing ? 152 : 168;

  return (
    <View style={[styles.container, { width: frameSize, height: frameSize }]}>
      {!isProcessing && !reduceMotion ? (
        <Animated.View
          style={[
            styles.sonarRing,
            {
              opacity: sonarOpacity,
              transform: [{ scale: sonarScale }],
            },
          ]}
        />
      ) : null}

      <Animated.View
        style={[
          styles.auraGlow,
          { transform: [{ scale: auraScale }] },
        ]}
      />

      <Animated.View
        style={[
          styles.secondaryRing,
          {
            transform: [{ scale: outerRingScale }, { rotate: secondaryRotate }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.primaryRing,
          {
            transform: [{ scale: innerRingScale }, { rotate: primaryRotate }],
          },
        ]}
      />

      <Animated.View style={{ transform: [{ scale: coreScale }] }}>
        <LinearGradient
          colors={AppTheme.gradients.voiceCore}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.coreSphere}
        >
          <View style={styles.coreHighlight} />
          <Ionicons
            name={isProcessing ? 'sparkles' : 'pulse'}
            size={32}
            color="#FFFFFF"
          />
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

/**
 * Seven-bar live metering equalizer paired beneath the orb during recording.
 */
export function AudioWaveformBars({ audioLevel }: { audioLevel: number }) {
  return (
    <View style={styles.waveRow}>
      {WAVEFORM_MULTIPLIERS.map((_, index) => {
        const barHeight = computeWaveformBarHeight(audioLevel, index, 24);
        return (
          <LinearGradient
            key={index}
            colors={AppTheme.gradients.voiceCore}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[styles.waveBar, { height: barHeight }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sonarRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: AppTheme.colors.brand,
  },
  auraGlow: {
    position: 'absolute',
    width: 146,
    height: 146,
    borderRadius: 73,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.2),
  },
  secondaryRing: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 63,
    borderWidth: 2,
    borderTopColor: '#22D3EE',
    borderRightColor: withAlpha('#0FAD94', 0.55),
    borderBottomColor: 'transparent',
    borderLeftColor: AppTheme.colors.brand,
  },
  primaryRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3.5,
    borderTopColor: AppTheme.colors.brand,
    borderRightColor: '#5EEAD4',
    borderBottomColor: '#22D3EE',
    borderLeftColor: '#6366F1',
  },
  coreSphere: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: AppTheme.colors.brand,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 16,
    elevation: 10,
  },
  coreHighlight: {
    position: 'absolute',
    top: 1,
    right: 1,
    bottom: 1,
    left: 1,
    borderRadius: 44,
    borderWidth: 1,
    borderColor: withAlpha('#FFFFFF', 0.32),
  },
  waveRow: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
  },
});
