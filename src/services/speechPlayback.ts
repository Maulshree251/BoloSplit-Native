import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';

export const TTS_MUTED_STORAGE_KEY = 'bolosplit_tts_muted';

let cachedPreferredVoice: { language: string; identifier?: string } | null = null;

export async function loadTtsMuted(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(TTS_MUTED_STORAGE_KEY);
    return raw === 'true';
  } catch {
    return false;
  }
}

export async function saveTtsMuted(muted: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(TTS_MUTED_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // Non-fatal persistence failure.
  }
}

export async function configurePlaybackAudioMode(): Promise<void> {
  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Ignore audio session cleanup failures across simulator/web targets.
  }
}

export async function stopSpeech(): Promise<void> {
  try {
    await Speech.stop();
  } catch {
    // Ignore stop errors if no utterance is queued.
  }
}

async function resolveVoicePreference(): Promise<{ language: string; identifier?: string }> {
  if (cachedPreferredVoice) {
    return cachedPreferredVoice;
  }

  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const indianVoice = voices.find((v) =>
      v.language.toLowerCase().startsWith('en-in')
    );
    if (indianVoice) {
      cachedPreferredVoice = {
        language: indianVoice.language,
        identifier: indianVoice.identifier,
      };
      return cachedPreferredVoice;
    }

    const usVoice = voices.find((v) =>
      v.language.toLowerCase().startsWith('en-us')
    );
    if (usVoice) {
      cachedPreferredVoice = {
        language: usVoice.language,
        identifier: usVoice.identifier,
      };
      return cachedPreferredVoice;
    }
  } catch {
    // Fall back to default OS en-IN language selection.
  }

  return { language: 'en-IN' };
}

/**
 * Speaks a Hinglish/English voice reply via expo-speech unless muted.
 */
export async function speakConfirmation(
  text: string,
  handlers?: {
    onStart?: () => void;
    onFinish?: () => void;
  }
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) {
    handlers?.onFinish?.();
    return;
  }

  await stopSpeech();
  await configurePlaybackAudioMode();
  const preferred = await resolveVoicePreference();

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    handlers?.onFinish?.();
  };

  Speech.speak(trimmed, {
    language: preferred.language,
    voice: preferred.identifier,
    rate: 1.02,
    pitch: 1.02,
    onStart: () => handlers?.onStart?.(),
    onDone: finish,
    onStopped: finish,
    onError: finish,
  });
}
