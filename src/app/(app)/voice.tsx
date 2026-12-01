import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAudioRecorder } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BoloPressable } from '@/components/BoloPressable';
import { AudioWaveformBars, VoiceOrb } from '@/components/VoiceOrb';
import { VoiceResultCard } from '@/components/VoiceResultCard';
import { useAppData } from '@/context/AppDataContext';
import { voiceService } from '@/services/appServices';
import {
  VOICE_RECORDING_OPTIONS,
  configureRecordingAudioMode,
  ensureMicrophonePermission,
  validateStoppedRecording,
} from '@/services/audioRecording';
import {
  configurePlaybackAudioMode,
  loadTtsMuted,
  saveTtsMuted,
  speakConfirmation,
  stopSpeech,
} from '@/services/speechPlayback';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import type { VoiceIngestResponse } from '@/types/models';
import {
  VOICE_QUICK_EXAMPLES,
  formatVoiceDuration,
  getVoiceErrorMeta,
  resolveVoiceResponseOutcome,
  smoothAudioLevel,
  type VoiceOverlayPhase,
} from '@/utils/voice';

/**
 * Siri-style Bolo Voice overlay supporting live 16 kHz .m4a capture via expo-audio,
 * Hinglish/English AI parsing, typed command fallback, and expo-speech replies.
 */
export default function VoiceModalScreen() {
  const router = useRouter();
  const { groupId, groupName } = useLocalSearchParams<{
    groupId?: string;
    groupName?: string;
  }>();
  const resolvedGroupId = groupId?.trim() || null;
  const resolvedGroupName = groupName?.trim() || null;

  const { refreshAllFeeds } = useAppData();

  const mountedRef = useRef(true);
  const requestGenRef = useRef(0);
  const isMutedRef = useRef(false);
  const hasNativeStopErrorRef = useRef(false);
  const isActionBusyRef = useRef(false);

  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS, (status) => {
    if (status.hasError) {
      hasNativeStopErrorRef.current = true;
    }
  });
  const recorderRef = useRef(recorder);
  useEffect(() => {
    recorderRef.current = recorder;
  }, [recorder]);

  const [phase, setPhase] = useState<VoiceOverlayPhase>('idle');
  const [statusText, setStatusText] = useState(
    'Listening complete • Understanding Hinglish & splitting...'
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [lastErrorCode, setLastErrorCode] = useState<string | null>(null);
  const [voiceResponse, setVoiceResponse] = useState<VoiceIngestResponse | null>(null);
  const [typedCommand, setTypedCommand] = useState('');
  const [audioLevel, setAudioLevel] = useState(0.08);
  const [elapsedMillis, setElapsedMillis] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [dotPulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (phase !== 'listening') {
      dotPulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(dotPulse, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(dotPulse, {
          toValue: 0,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [dotPulse, phase]);

  // Poll live metering & duration at 20 Hz only while recording.
  useEffect(() => {
    if (phase !== 'listening') return;
    const interval = setInterval(() => {
      const currentRecorder = recorderRef.current;
      const status = currentRecorder.getStatus();
      setElapsedMillis(status.durationMillis);
      setAudioLevel((prev) => smoothAudioLevel(prev, status.metering));
    }, 50);
    return () => clearInterval(interval);
  }, [phase]);

  const stopRecorderSafely = useCallback(async () => {
    const activeRecorder = recorderRef.current;
    try {
      const status = activeRecorder.getStatus();
      if (activeRecorder.isRecording || status.isRecording || status.canRecord) {
        await activeRecorder.stop();
      }
    } catch {
      // Ignore cleanup stop failures (e.g. recorder already released).
    }
    await configurePlaybackAudioMode();
  }, []);

  const applyVoiceResponse = useCallback(
    async (response: VoiceIngestResponse, gen: number) => {
      if (!mountedRef.current || gen !== requestGenRef.current) return;

      const outcome = resolveVoiceResponseOutcome(response);

      if (outcome.phase === 'ambiguous') {
        setLastErrorCode(outcome.errorCode);
        setErrorMessage(outcome.message);
        setPhase('ambiguous');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        if (!isMutedRef.current) {
          void speakConfirmation(outcome.spokenText, {
            onStart: () => mountedRef.current && setIsSpeaking(true),
            onFinish: () => mountedRef.current && setIsSpeaking(false),
          });
        }
        return;
      }

      if (outcome.phase === 'error') {
        setLastErrorCode(outcome.errorCode);
        setErrorMessage(outcome.message);
        setPhase('error');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        if (!isMutedRef.current) {
          void speakConfirmation(outcome.spokenText, {
            onStart: () => mountedRef.current && setIsSpeaking(true),
            onFinish: () => mountedRef.current && setIsSpeaking(false),
          });
        }
        return;
      }

      setLastErrorCode(null);
      if (outcome.clearTypedCommand) {
        setTypedCommand('');
      }
      setVoiceResponse(outcome.response);
      setPhase('success');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (outcome.spokenText && !isMutedRef.current) {
        void speakConfirmation(outcome.spokenText, {
          onStart: () => mountedRef.current && setIsSpeaking(true),
          onFinish: () => mountedRef.current && setIsSpeaking(false),
        });
      }

      if (outcome.shouldRefreshFeeds) {
        await refreshAllFeeds();
      }
    },
    [refreshAllFeeds]
  );

  const startListening = useCallback(async () => {
    const gen = ++requestGenRef.current;
    hasNativeStopErrorRef.current = false;
    await stopSpeech();
    if (!mountedRef.current || gen !== requestGenRef.current) return;

    setIsSpeaking(false);
    setLastErrorCode(null);
    setVoiceResponse(null);
    setErrorMessage('');

    try {
      const granted = await ensureMicrophonePermission();
      if (!mountedRef.current || gen !== requestGenRef.current) return;

      if (!granted) {
        setPhase('permissionDenied');
        return;
      }

      await stopRecorderSafely();
      await configureRecordingAudioMode();
      await recorderRef.current.prepareToRecordAsync(VOICE_RECORDING_OPTIONS);
      recorderRef.current.record();

      if (!mountedRef.current || gen !== requestGenRef.current) {
        await stopRecorderSafely();
        return;
      }

      setElapsedMillis(0);
      setAudioLevel(0.08);
      setPhase('listening');
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (error) {
      if (!mountedRef.current || gen !== requestGenRef.current) return;
      setPhase('error');
      setErrorMessage(
        error instanceof Error
          ? `Could not start recording: ${error.message}`
          : 'Could not access microphone.'
      );
    }
  }, [stopRecorderSafely]);

  const startListeningRef = useRef(startListening);
  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Load persisted TTS preference & begin listening immediately on mount.
  useEffect(() => {
    mountedRef.current = true;
    void loadTtsMuted().then((muted) => {
      if (!mountedRef.current) return;
      isMutedRef.current = muted;
      setIsMuted(muted);
    });

    const startTimer = setTimeout(() => {
      void startListeningRef.current();
    }, 0);

    return () => {
      mountedRef.current = false;
      requestGenRef.current += 1;
      clearTimeout(startTimer);
      void stopSpeech();
      void (async () => {
        try {
          const activeRecorder = recorderRef.current;
          const status = activeRecorder.getStatus();
          if (activeRecorder.isRecording || status.isRecording || status.canRecord) {
            await activeRecorder.stop();
          }
        } catch {
          // Ignore recorder teardown failures on unmount.
        }
        await configurePlaybackAudioMode();
      })();
    };
  }, []);

  const finishAndSubmitRecording = async () => {
    if (phase !== 'listening' || isActionBusyRef.current) return;
    isActionBusyRef.current = true;

    const gen = ++requestGenRef.current;
    try {
      const activeRecorder = recorderRef.current;
      const beforeStop = activeRecorder.getStatus();
      try {
        await activeRecorder.stop();
      } catch {
        hasNativeStopErrorRef.current = true;
      }
      const afterStop = activeRecorder.getStatus();
      await configurePlaybackAudioMode();

      if (!mountedRef.current || gen !== requestGenRef.current) return;

      const validation = validateStoppedRecording(
        beforeStop,
        afterStop,
        activeRecorder.uri,
        hasNativeStopErrorRef.current
      );

      if (!validation.ok) {
        setLastErrorCode('UNCLEAR_AUDIO');
        setErrorMessage(validation.message);
        setPhase('error');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setAudioLevel(0.4);
      setStatusText('Listening complete • Understanding Hinglish & splitting...');
      setPhase('processing');

      const response = await voiceService.sendVoiceAudio(
        validation.fileUri,
        resolvedGroupId
      );
      await applyVoiceResponse(response, gen);
    } catch (error) {
      if (!mountedRef.current || gen !== requestGenRef.current) return;
      setLastErrorCode(null);
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to process voice recording.'
      );
      setPhase('error');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      isActionBusyRef.current = false;
    }
  };

  const switchToTyping = async () => {
    requestGenRef.current += 1;
    await stopRecorderSafely();
    await stopSpeech();
    if (!mountedRef.current) return;
    setIsSpeaking(false);
    setLastErrorCode(null);
    setPhase('typing');
  };

  const submitTypedCommand = async () => {
    const trimmed = typedCommand.trim();
    if (!trimmed || phase !== 'typing' || isActionBusyRef.current) return;
    isActionBusyRef.current = true;

    const gen = ++requestGenRef.current;
    setIsSpeaking(false);
    setLastErrorCode(null);
    setStatusText('Processing command...');
    setPhase('processing');

    try {
      await stopSpeech();
      const response = await voiceService.sendVoiceText(trimmed, resolvedGroupId);
      await applyVoiceResponse(response, gen);
    } catch (error) {
      if (!mountedRef.current || gen !== requestGenRef.current) return;
      setLastErrorCode(null);
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to process command.'
      );
      setPhase('error');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      isActionBusyRef.current = false;
    }
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    void saveTtsMuted(nextMuted);
    if (nextMuted) {
      setIsSpeaking(false);
      void stopSpeech();
    }
  };

  const handleClose = async () => {
    requestGenRef.current += 1;
    await stopRecorderSafely();
    await stopSpeech();
    router.back();
  };

  const dotScale = dotPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.78, 1.24],
  });
  const dotOpacity = dotPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });

  const errorMeta = getVoiceErrorMeta(lastErrorCode);
  const canSendTyped = typedCommand.trim().length > 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          {/* Top Header */}
          <View style={styles.header}>
            <View style={styles.badge}>
              <Ionicons
                name={resolvedGroupName ? 'people' : 'sparkles'}
                size={14}
                color={AppTheme.colors.brand}
              />
              <Text style={styles.badgeText} numberOfLines={1}>
                {resolvedGroupName || 'BoloSplit AI'}
              </Text>
            </View>

            <View style={styles.headerControls}>
              <BoloPressable
                onPress={toggleMute}
                haptic="light"
                accessibilityLabel={
                  isMuted ? 'Unmute voice replies' : 'Mute voice replies'
                }
                style={styles.iconBtn}
              >
                <Ionicons
                  name={
                    isMuted
                      ? 'volume-mute'
                      : isSpeaking
                        ? 'volume-high'
                        : 'volume-medium'
                  }
                  size={18}
                  color={
                    isMuted ? AppTheme.colors.textSecondary : AppTheme.colors.brand
                  }
                />
              </BoloPressable>

              <BoloPressable
                onPress={() => void handleClose()}
                haptic="light"
                accessibilityLabel="Close voice overlay"
                style={styles.iconBtn}
              >
                <Ionicons name="close" size={18} color={AppTheme.colors.textSecondary} />
              </BoloPressable>
            </View>
          </View>

          {/* Center State Body */}
          <View style={styles.body}>
            {(phase === 'idle' || phase === 'listening') && (
              <View style={styles.centeredState}>
                <VoiceOrb audioLevel={audioLevel} isProcessing={false} />
                <AudioWaveformBars audioLevel={audioLevel} />

                <View style={styles.listeningLabels}>
                  <View style={styles.timerRow}>
                    <Animated.View
                      style={[
                        styles.recDot,
                        { opacity: dotOpacity, transform: [{ scale: dotScale }] },
                      ]}
                    />
                    <Text style={styles.timerText}>
                      Listening  {formatVoiceDuration(elapsedMillis)}
                    </Text>
                  </View>
                  <Text style={styles.hintText}>
                    Speak in Hinglish or English — e.g. &ldquo;500 chai nashta split with Sahaj&rdquo;
                  </Text>
                </View>
              </View>
            )}

            {phase === 'processing' && (
              <View style={styles.centeredState}>
                <VoiceOrb audioLevel={0.4} isProcessing />
                <View style={styles.processingMeta}>
                  <ActivityIndicator color={AppTheme.colors.brand} />
                  <Text style={styles.processingText}>{statusText}</Text>
                </View>
              </View>
            )}

            {phase === 'typing' && (
              <ScrollView
                style={styles.typingScroll}
                contentContainerStyle={styles.typingContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.typingHeading}>Type your expense or query</Text>
                <TextInput
                  style={styles.textInput}
                  value={typedCommand}
                  onChangeText={setTypedCommand}
                  placeholder="e.g. Add 450 coffee split equally with Rahul"
                  placeholderTextColor={AppTheme.colors.textTertiary}
                  multiline
                  numberOfLines={3}
                  autoFocus
                  returnKeyType="send"
                  onSubmitEditing={() => void submitTypedCommand()}
                />

                <View style={styles.examplesBox}>
                  <Text style={styles.examplesLabel}>Try one:</Text>
                  {VOICE_QUICK_EXAMPLES.map((sample) => (
                    <BoloPressable
                      key={sample}
                      haptic="light"
                      pressScale={0.98}
                      onPress={() => setTypedCommand(sample)}
                      style={styles.sampleCard}
                    >
                      <Text style={styles.sampleText}>&ldquo;{sample}&rdquo;</Text>
                      <Ionicons
                        name="arrow-up-circle-outline"
                        size={16}
                        color={AppTheme.colors.brand}
                      />
                    </BoloPressable>
                  ))}
                </View>
              </ScrollView>
            )}

            {phase === 'success' && voiceResponse && (
              <VoiceResultCard response={voiceResponse} />
            )}

            {phase === 'ambiguous' && (
              <View style={styles.centeredState}>
                <View
                  style={[
                    styles.statusIconCircle,
                    { backgroundColor: withAlpha(AppTheme.colors.warning, 0.16) },
                  ]}
                >
                  <Ionicons
                    name="help-circle"
                    size={44}
                    color={AppTheme.colors.warning}
                  />
                </View>
                <Text style={styles.stateTitle}>Quick Clarification</Text>
                <View style={styles.clarificationBox}>
                  <Text style={styles.clarificationText}>{errorMessage}</Text>
                </View>
              </View>
            )}

            {phase === 'permissionDenied' && (
              <View style={styles.centeredState}>
                <View
                  style={[
                    styles.statusIconCircle,
                    { backgroundColor: withAlpha(AppTheme.colors.warning, 0.16) },
                  ]}
                >
                  <Ionicons name="mic-off" size={44} color={AppTheme.colors.warning} />
                </View>
                <Text style={styles.stateTitle}>Microphone Access Needed</Text>
                <Text style={styles.stateSubtitle}>
                  Enable Microphone permission in Settings to speak expenses, or type your command below.
                </Text>
              </View>
            )}

            {phase === 'error' && (
              <View style={styles.centeredState}>
                <View
                  style={[
                    styles.statusIconCircle,
                    { backgroundColor: withAlpha(AppTheme.colors.owedNegative, 0.16) },
                  ]}
                >
                  <Ionicons
                    name={errorMeta.icon}
                    size={38}
                    color={AppTheme.colors.owedNegative}
                  />
                </View>
                <Text style={styles.stateTitle}>{errorMeta.headline}</Text>
                <Text style={styles.stateSubtitle}>{errorMessage}</Text>
              </View>
            )}
          </View>

          {/* Bottom Action Controls */}
          <View style={styles.footer}>
            {(phase === 'idle' || phase === 'listening') && (
              <View style={styles.actionRow}>
                <BoloPressable
                  haptic="light"
                  onPress={() => void switchToTyping()}
                  style={styles.secondaryPillBtn}
                >
                  <Ionicons
                    name="keypad"
                    size={16}
                    color={AppTheme.colors.textPrimary}
                  />
                  <Text style={styles.secondaryPillText}>Type</Text>
                </BoloPressable>

                <BoloPressable
                  haptic="medium"
                  onPress={() => void finishAndSubmitRecording()}
                  style={styles.flex}
                >
                  <LinearGradient
                    colors={AppTheme.gradients.danger}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryPillGradient}
                  >
                    <Ionicons name="stop-circle" size={20} color="#FFFFFF" />
                    <Text style={styles.primaryPillText}>End</Text>
                  </LinearGradient>
                </BoloPressable>
              </View>
            )}

            {phase === 'processing' && (
              <BoloPressable
                haptic="light"
                onPress={() => void handleClose()}
                style={styles.cancelChip}
              >
                <Text style={styles.cancelChipText}>Cancel</Text>
              </BoloPressable>
            )}

            {phase === 'typing' && (
              <View style={styles.actionRow}>
                <BoloPressable
                  haptic="light"
                  onPress={() => void startListening()}
                  style={styles.secondaryPillBtn}
                >
                  <Ionicons name="mic" size={16} color={AppTheme.colors.brand} />
                  <Text style={styles.secondaryPillText}>Speak</Text>
                </BoloPressable>

                <BoloPressable
                  haptic="medium"
                  disabled={!canSendTyped}
                  onPress={() => void submitTypedCommand()}
                  style={styles.flex}
                >
                  {canSendTyped ? (
                    <LinearGradient
                      colors={AppTheme.gradients.brand}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryPillGradient}
                    >
                      <Ionicons name="arrow-up-circle" size={19} color="#FFFFFF" />
                      <Text style={styles.primaryPillText}>Send Command</Text>
                    </LinearGradient>
                  ) : (
                    <View style={styles.disabledPillBtn}>
                      <Ionicons
                        name="arrow-up-circle"
                        size={19}
                        color={AppTheme.colors.textTertiary}
                      />
                      <Text style={styles.disabledPillText}>Send Command</Text>
                    </View>
                  )}
                </BoloPressable>
              </View>
            )}

            {phase === 'success' && (
              <View style={styles.actionRow}>
                <BoloPressable
                  haptic="light"
                  onPress={() => void startListening()}
                  style={[styles.secondaryPillBtn, styles.flex]}
                >
                  <Ionicons name="mic" size={16} color={AppTheme.colors.brand} />
                  <Text style={styles.secondaryPillText}>Speak Another</Text>
                </BoloPressable>

                <BoloPressable
                  haptic="light"
                  onPress={() => void handleClose()}
                  style={styles.flex}
                >
                  <LinearGradient
                    colors={AppTheme.gradients.brand}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryPillGradient}
                  >
                    <Text style={styles.primaryPillText}>Done</Text>
                  </LinearGradient>
                </BoloPressable>
              </View>
            )}

            {(phase === 'ambiguous' || phase === 'error') && (
              <View style={styles.actionRow}>
                <BoloPressable
                  haptic="light"
                  onPress={() => void switchToTyping()}
                  style={styles.secondaryPillBtn}
                >
                  <Ionicons
                    name="keypad"
                    size={16}
                    color={AppTheme.colors.textPrimary}
                  />
                  <Text style={styles.secondaryPillText}>Type</Text>
                </BoloPressable>

                <BoloPressable
                  haptic="medium"
                  onPress={() => void startListening()}
                  style={styles.flex}
                >
                  <LinearGradient
                    colors={AppTheme.gradients.brand}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryPillGradient}
                  >
                    <Ionicons name="mic" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryPillText}>Try Speaking Again</Text>
                  </LinearGradient>
                </BoloPressable>
              </View>
            )}

            {phase === 'permissionDenied' && (
              <View style={styles.actionRow}>
                <BoloPressable
                  haptic="light"
                  onPress={() => void switchToTyping()}
                  style={[styles.secondaryPillBtn, styles.flex]}
                >
                  <Ionicons
                    name="keypad"
                    size={16}
                    color={AppTheme.colors.textPrimary}
                  />
                  <Text style={styles.secondaryPillText}>Type Instead</Text>
                </BoloPressable>

                <BoloPressable
                  haptic="light"
                  onPress={() => void Linking.openSettings()}
                  style={styles.flex}
                >
                  <LinearGradient
                    colors={AppTheme.gradients.brand}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryPillGradient}
                  >
                    <Text style={styles.primaryPillText}>Open Settings</Text>
                  </LinearGradient>
                </BoloPressable>
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#111114',
  },
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 24,
    justifyContent: 'space-between',
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  badge: {
    flexShrink: 1,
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
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppTheme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centeredState: {
    width: '100%',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 8,
  },
  listeningLabels: {
    alignItems: 'center',
    gap: 6,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AppTheme.colors.danger,
  },
  timerText: {
    fontSize: 17,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  hintText: {
    fontSize: 14,
    lineHeight: 20,
    color: AppTheme.colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  processingMeta: {
    alignItems: 'center',
    gap: 10,
  },
  processingText: {
    fontSize: 14,
    fontWeight: '500',
    color: AppTheme.colors.textSecondary,
    textAlign: 'center',
  },
  typingScroll: {
    width: '100%',
  },
  typingContent: {
    gap: 14,
    paddingVertical: 8,
  },
  typingHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  textInput: {
    minHeight: 84,
    maxHeight: 132,
    padding: 14,
    borderRadius: AppTheme.radii.lg,
    backgroundColor: AppTheme.colors.surface,
    borderWidth: 1.2,
    borderColor: withAlpha(AppTheme.colors.brand, 0.5),
    color: AppTheme.colors.textPrimary,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  examplesBox: {
    gap: 8,
  },
  examplesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
  },
  sampleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: AppTheme.radii.md,
    backgroundColor: AppTheme.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AppTheme.colors.border,
  },
  sampleText: {
    flex: 1,
    fontSize: 13,
    color: AppTheme.colors.textPrimary,
  },
  statusIconCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: AppTheme.colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  clarificationBox: {
    width: '100%',
    padding: 14,
    borderRadius: AppTheme.radii.lg,
    backgroundColor: AppTheme.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AppTheme.colors.border,
  },
  clarificationText: {
    fontSize: 14,
    lineHeight: 21,
    color: AppTheme.colors.textPrimary,
    textAlign: 'center',
  },
  footer: {
    width: '100%',
    alignItems: 'center',
  },
  actionRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  secondaryPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: AppTheme.colors.surfaceElevated,
  },
  secondaryPillText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  primaryPillGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  primaryPillText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabledPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: AppTheme.colors.surfaceElevated,
  },
  disabledPillText: {
    fontSize: 16,
    fontWeight: '700',
    color: AppTheme.colors.textTertiary,
  },
  cancelChip: {
    paddingHorizontal: 26,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: AppTheme.colors.surfaceElevated,
  },
  cancelChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
  },
});
