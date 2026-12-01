import {
  AudioQuality,
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type RecorderState,
  type RecordingOptions,
} from 'expo-audio';

const MIN_VALID_RECORDING_MS = 300;
const MIN_VALID_FILE_BYTES = 256;

/**
 * 16 kHz mono AAC (.m4a) with decibel metering enabled for Hinglish/English AI upload.
 */
export const VOICE_RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
  android: {
    ...RecordingPresets.HIGH_QUALITY.android,
    sampleRate: 16000,
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
  },
  ios: {
    ...RecordingPresets.HIGH_QUALITY.ios,
    sampleRate: 16000,
    audioQuality: AudioQuality.HIGH,
  },
};

export async function ensureMicrophonePermission(): Promise<boolean> {
  const current = await getRecordingPermissionsAsync();
  if (current.granted) {
    return true;
  }
  const requested = await requestRecordingPermissionsAsync();
  return requested.granted;
}

export async function configureRecordingAudioMode(): Promise<void> {
  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
    interruptionMode: 'doNotMix',
    shouldPlayInBackground: false,
    shouldRouteThroughEarpiece: false,
  });
}

export type RecordingStopValidation =
  | { ok: true; fileUri: string }
  | { ok: false; message: string };

/**
 * Validates that a stopped recording captured meaningful audio rather than an empty tap.
 */
export function validateStoppedRecording(
  beforeStop: RecorderState,
  afterStop: RecorderState,
  recorderUri: string | null,
  hadNativeStopError: boolean
): RecordingStopValidation {
  const fileUri = afterStop.url ?? recorderUri ?? beforeStop.url;
  const recordedMs = beforeStop.durationMillis;
  const fileSize = afterStop.fileSize > 0 ? afterStop.fileSize : beforeStop.fileSize;

  if (hadNativeStopError || !fileUri) {
    return {
      ok: false,
      message: 'No audio was captured. Please hold or speak for a moment and try again.',
    };
  }

  if (recordedMs > 0 && recordedMs < MIN_VALID_RECORDING_MS) {
    return {
      ok: false,
      message: 'Recording was too short. Please speak clearly and tap End.',
    };
  }

  if (fileSize > 0 && fileSize <= MIN_VALID_FILE_BYTES) {
    return {
      ok: false,
      message: 'No audio was captured. Please try speaking again.',
    };
  }

  return { ok: true, fileUri };
}
