import { APIClient } from './apiClient';
import { AuthService } from './authService';
import { firebaseAuthProvider } from './firebaseAuthProvider';
import { LedgerService } from './ledgerService';
import { VoiceService } from './voiceService';

/**
 * Shared service instances wired once for AuthContext and AppDataContext
 * (equivalent to iOS AppEnvironment dependency wiring).
 */
export const authService = new AuthService(undefined, firebaseAuthProvider);
export const apiClient = new APIClient(authService);
export const ledgerService = new LedgerService(apiClient);
export const voiceService = new VoiceService(apiClient);
