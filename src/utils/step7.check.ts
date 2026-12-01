import { AppTheme } from '../theme/appTheme';
import type { VoiceIngestResponse } from '../types/models';
import {
  computeWaveformBarHeight,
  doesVoiceMutateLedger,
  formatVoiceDuration,
  getVoiceActionBadgeMeta,
  getVoiceErrorMeta,
  normalizeMeteringDb,
  resolveVoiceResponseOutcome,
  smoothAudioLevel,
} from './voice';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export function runStep7Checks(): void {
  assert(normalizeMeteringDb(-55) === 0, 'min metering maps to 0');
  assert(normalizeMeteringDb(-4) === 1, 'max metering maps to 1');
  assert(normalizeMeteringDb(-160) === 0, 'below min clamps to 0');
  assert(normalizeMeteringDb(undefined) === 0.08, 'missing metering falls back softly');

  const smoothed = smoothAudioLevel(0.2, -4);
  assert(Math.abs(smoothed - 0.64) < 0.0001, `smooth level mismatch: ${smoothed}`);

  assert(formatVoiceDuration(0) === '0:00', 'duration 0ms');
  assert(formatVoiceDuration(65_400) === '1:05', 'duration 65s');
  assert(computeWaveformBarHeight(1, 3, 24) === 24, 'center waveform bar reaches maxHeight');
  assert(computeWaveformBarHeight(0, 0, 24) >= 5, 'minimum waveform floor height');

  const multiCreate: VoiceIngestResponse = {
    status: 'SUCCESS',
    action_type: 'MULTI_CREATE',
    count: 2,
    expenses: [],
    self_expenses: [],
    spoken_confirmation: '2 expenses add kar diye.',
    is_ambiguous: false,
  };
  const multiMeta = getVoiceActionBadgeMeta(multiCreate);
  assert(multiMeta.title === '2 EXPENSES ADDED', `badge title: ${multiMeta.title}`);
  assert(multiMeta.color === AppTheme.colors.owedPositive, 'positive badge color');
  assert(doesVoiceMutateLedger(multiCreate), 'MULTI_CREATE mutates ledger');

  const multiOutcome = resolveVoiceResponseOutcome(multiCreate);
  assert(multiOutcome.phase === 'success', 'MULTI_CREATE resolves to success');
  assert(multiOutcome.shouldRefreshFeeds, 'MULTI_CREATE triggers feed refresh');
  assert(multiOutcome.clearTypedCommand, 'success clears typed input');

  const getQuery: VoiceIngestResponse = {
    status: 'SUCCESS',
    action_type: 'GET',
    count: 0,
    expenses: [],
    self_expenses: [],
    spoken_confirmation: 'Rahul owes you ₹500.',
    is_ambiguous: false,
  };
  const getOutcome = resolveVoiceResponseOutcome(getQuery);
  assert(getOutcome.phase === 'success', 'GET resolves to success');
  assert(!getOutcome.shouldRefreshFeeds, 'GET does not force ledger mutation refresh');
  assert(getVoiceActionBadgeMeta(getQuery).title === 'BALANCE SUMMARY', 'GET badge title');

  const ambiguousResp: VoiceIngestResponse = {
    status: 'AMBIGUOUS',
    action_type: 'CREATE',
    count: 0,
    expenses: [],
    self_expenses: [],
    is_ambiguous: true,
    clarification_prompt: 'Found multiple friends named Sahaj. Which one?',
    spoken_confirmation: 'Did you mean Sahaj Patel or Sahaj Sharma?',
    error_code: 'AMBIGUOUS_FRIEND',
  };
  const ambOutcome = resolveVoiceResponseOutcome(ambiguousResp);
  assert(ambOutcome.phase === 'ambiguous', 'AMBIGUOUS resolves to ambiguous');
  assert(
    ambOutcome.spokenText === 'Did you mean Sahaj Patel or Sahaj Sharma?',
    'spoken reply uses spoken_confirmation'
  );
  assert(!ambOutcome.clearTypedCommand, 'ambiguous preserves typed command');

  const errorResp: VoiceIngestResponse = {
    status: 'ERROR',
    action_type: 'UNKNOWN',
    count: 0,
    expenses: [],
    self_expenses: [],
    is_ambiguous: false,
    clarification_prompt: "Couldn't find friend 'Rishab'.",
    error_code: 'UNKNOWN_FRIEND',
  };
  const errOutcome = resolveVoiceResponseOutcome(errorResp);
  assert(errOutcome.phase === 'error', 'ERROR resolves to error');
  assert(errOutcome.errorCode === 'UNKNOWN_FRIEND', 'errorCode preserved');
  assert(!errOutcome.clearTypedCommand, 'error preserves typed command');
  assert(getVoiceErrorMeta('UNCLEAR_AUDIO').headline === 'Sound Was Not Clear', 'unclear headline');
  assert(getVoiceErrorMeta('UNKNOWN_FRIEND').headline === 'Friend Not Found', 'unknown friend headline');
}
