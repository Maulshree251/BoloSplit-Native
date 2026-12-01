import { AppTheme, type IoniconName } from '../theme/appTheme';
import type { VoiceIngestResponse } from '../types/models';

export type VoiceOverlayPhase =
  | 'idle'
  | 'permissionDenied'
  | 'listening'
  | 'typing'
  | 'processing'
  | 'success'
  | 'ambiguous'
  | 'error';

export const VOICE_QUICK_EXAMPLES = [
  'Add 500 petrol split with Sahaj',
  'Maine Rahul ko 250 UPI kar diye',
  'What are my current balances?',
] as const;

export const WAVEFORM_MULTIPLIERS = [0.42, 0.72, 0.96, 1.0, 0.88, 0.64, 0.4] as const;

const MIN_METERING_DB = -55;
const MAX_METERING_DB = -4;

/** Maps decibels (-55 dB silence ... -4 dB loud speech) onto 0.0...1.0. */
export function normalizeMeteringDb(db: number | null | undefined): number {
  if (db === null || db === undefined || !Number.isFinite(db)) {
    return 0.08;
  }
  const clamped = Math.min(Math.max(db, MIN_METERING_DB), MAX_METERING_DB);
  return (clamped - MIN_METERING_DB) / (MAX_METERING_DB - MIN_METERING_DB);
}

/** Smooth rise & gentle decay matching iOS AudioRecorderService metering. */
export function smoothAudioLevel(
  previousLevel: number,
  db: number | null | undefined
): number {
  if (db === null || db === undefined || !Number.isFinite(db)) {
    return Math.max(0.06, previousLevel * 0.75);
  }
  const normalized = normalizeMeteringDb(db);
  return previousLevel * 0.45 + normalized * 0.55;
}

/** Computes a single reactive waveform bar height (in px) for the 7-bar equalizer. */
export function computeWaveformBarHeight(
  audioLevel: number,
  index: number,
  maxHeight = 24
): number {
  const clampedLevel = Math.min(Math.max(audioLevel, 0.06), 1);
  const multiplier = WAVEFORM_MULTIPLIERS[index] ?? 0.5;
  return Math.max(5, maxHeight * clampedLevel * multiplier);
}

/** Formats milliseconds into M:SS (e.g. "0:04"). */
export function formatVoiceDuration(durationMillis: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMillis / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function normalizeVoiceAction(actionType: string | null | undefined): string {
  return (actionType ?? '').trim().toUpperCase();
}

export function doesVoiceMutateLedger(response: VoiceIngestResponse): boolean {
  const upperStatus = (response.status ?? '').trim().toUpperCase();
  return (
    !response.is_ambiguous &&
    upperStatus === 'SUCCESS' &&
    normalizeVoiceAction(response.action_type) !== 'GET'
  );
}

export function getVoiceActionBadgeMeta(response: VoiceIngestResponse): {
  title: string;
  icon: IoniconName;
  color: string;
} {
  const action = normalizeVoiceAction(response.action_type);
  switch (action) {
    case 'CREATE':
    case 'MULTI_CREATE':
      return {
        title: response.count > 1 ? `${response.count} EXPENSES ADDED` : 'EXPENSE ADDED',
        icon: 'checkmark-circle',
        color: AppTheme.colors.owedPositive,
      };
    case 'UPDATE':
      return {
        title: 'EXPENSE UPDATED',
        icon: 'checkmark-circle',
        color: AppTheme.colors.owedPositive,
      };
    case 'DELETE':
      return {
        title: 'EXPENSE DELETED',
        icon: 'trash',
        color: AppTheme.colors.owedNegative,
      };
    case 'SETTLE':
      return {
        title: 'SETTLEMENT RECORDED',
        icon: 'checkmark-circle',
        color: AppTheme.colors.owedPositive,
      };
    case 'GET':
      return {
        title: 'BALANCE SUMMARY',
        icon: 'wallet',
        color: AppTheme.colors.brand,
      };
    default:
      return {
        title: action || 'COMPLETED',
        icon: 'checkmark-circle',
        color: AppTheme.colors.owedPositive,
      };
  }
}

export function getVoiceErrorMeta(errorCode: string | null | undefined): {
  headline: string;
  icon: IoniconName;
} {
  switch ((errorCode ?? '').trim().toUpperCase()) {
    case 'UNCLEAR_AUDIO':
      return { headline: 'Sound Was Not Clear', icon: 'mic-off' };
    case 'LOW_CONFIDENCE':
      return { headline: 'Command Was Unclear', icon: 'help-circle' };
    case 'UNKNOWN_FRIEND':
      return { headline: 'Friend Not Found', icon: 'person-add' };
    case 'AMBIGUOUS_FRIEND':
      return { headline: 'Multiple Friends Match', icon: 'people' };
    case 'UNKNOWN_GROUP':
    case 'AMBIGUOUS_GROUP':
      return { headline: 'Group Not Found', icon: 'people-circle' };
    case 'INVALID_AMOUNT':
      return { headline: 'Amount Was Unclear', icon: 'cash' };
    case 'UNRESOLVED_SPLIT':
      return { headline: 'Split Was Unclear', icon: 'git-network' };
    case 'AMBIGUOUS_CANDIDATE':
      return { headline: 'Quick Clarification', icon: 'help-circle' };
    default:
      return { headline: "Didn't Catch That", icon: 'warning' };
  }
}

export type VoiceOutcomeResolution =
  | {
      phase: 'ambiguous';
      errorCode: string | null;
      message: string;
      spokenText: string;
      shouldRefreshFeeds: false;
      clearTypedCommand: false;
    }
  | {
      phase: 'error';
      errorCode: string | null;
      message: string;
      spokenText: string;
      shouldRefreshFeeds: false;
      clearTypedCommand: false;
    }
  | {
      phase: 'success';
      errorCode: null;
      response: VoiceIngestResponse;
      spokenText: string | null;
      shouldRefreshFeeds: boolean;
      clearTypedCommand: true;
    };

/**
 * Pure state-transition resolver matching iOS VoiceViewModel.handleVoiceResponse.
 */
export function resolveVoiceResponseOutcome(
  response: VoiceIngestResponse
): VoiceOutcomeResolution {
  const upperStatus = (response.status ?? '').trim().toUpperCase();

  if (response.is_ambiguous || upperStatus === 'AMBIGUOUS') {
    const prompt =
      response.clarification_prompt ??
      response.spoken_confirmation ??
      'Found multiple matching records. Please clarify.';
    return {
      phase: 'ambiguous',
      errorCode: response.error_code ?? null,
      message: prompt,
      spokenText: response.spoken_confirmation ?? prompt,
      shouldRefreshFeeds: false,
      clearTypedCommand: false,
    };
  }

  if (upperStatus !== 'SUCCESS') {
    const message =
      response.clarification_prompt ??
      response.spoken_confirmation ??
      'Sound was not clear. Please speak again clearly.';
    return {
      phase: 'error',
      errorCode: response.error_code ?? null,
      message,
      spokenText: response.spoken_confirmation ?? message,
      shouldRefreshFeeds: false,
      clearTypedCommand: false,
    };
  }

  return {
    phase: 'success',
    errorCode: null,
    response,
    spokenText: response.spoken_confirmation ?? null,
    shouldRefreshFeeds: normalizeVoiceAction(response.action_type) !== 'GET',
    clearTypedCommand: true,
  };
}
