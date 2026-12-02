import type { AuthHeaderProvider } from './apiClient';

const DEV_EMAIL_STORAGE_KEY = 'bolosplit.dev.userEmail';

const defaultAsyncStorage: StorageAdapter = {
  async getItem(key: string) {
    const mod = await import('@react-native-async-storage/async-storage');
    return mod.default.getItem(key);
  },
  async setItem(key: string, value: string) {
    const mod = await import('@react-native-async-storage/async-storage');
    return mod.default.setItem(key, value);
  },
  async removeItem(key: string) {
    const mod = await import('@react-native-async-storage/async-storage');
    return mod.default.removeItem(key);
  },
};

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  isDevMode: boolean;
}

export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export type AuthErrorCode =
  | 'INVALID_EMAIL'
  | 'NOT_AUTHENTICATED'
  | 'FIREBASE_NOT_CONFIGURED'
  | 'CANCELLED'
  | 'MISSING_GOOGLE_ID_TOKEN';

/** Hook for Firebase ID tokens once Firebase client credentials are configured. */
export interface FirebaseTokenProvider {
  waitForAuthReady?(): Promise<AuthUser | null>;
  getCurrentUser(): AuthUser | null;
  getIdToken(forceRefresh: boolean): Promise<string>;
  signInWithGoogle(): Promise<AuthUser>;
  signOut(): Promise<void>;
}

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  const dotIndex = trimmed.lastIndexOf('.');
  return atIndex > 0 && dotIndex > atIndex + 1 && dotIndex < trimmed.length - 1;
}

export function makeDevUser(email: string): AuthUser {
  const clean = email.trim().toLowerCase();
  const rawName = clean.split('@')[0] || 'Test User';
  const displayName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
  return {
    uid: `dev-${clean}`,
    email: clean,
    displayName,
    photoURL: null,
    isDevMode: true,
  };
}

/**
 * Auth service supporting persisted X-User-Email developer quick sign-in
 * and optional Firebase Bearer token provider.
 */
export class AuthService implements AuthHeaderProvider {
  private readonly storage: StorageAdapter;
  private readonly firebaseProvider?: FirebaseTokenProvider;
  private currentUser: AuthUser | null = null;

  constructor(
    storage: StorageAdapter = defaultAsyncStorage,
    firebaseProvider?: FirebaseTokenProvider
  ) {
    this.storage = storage;
    this.firebaseProvider = firebaseProvider;
  }

  getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  async restoreSession(): Promise<AuthUser | null> {
    if (this.firebaseProvider) {
      const fbUser = this.firebaseProvider.waitForAuthReady
        ? await this.firebaseProvider.waitForAuthReady()
        : this.firebaseProvider.getCurrentUser();
      if (fbUser) {
        this.currentUser = fbUser;
        return fbUser;
      }
    }

    const savedDevEmail = await this.storage.getItem(DEV_EMAIL_STORAGE_KEY);
    if (savedDevEmail && isValidEmail(savedDevEmail)) {
      const user = makeDevUser(savedDevEmail);
      this.currentUser = user;
      return user;
    }

    this.currentUser = null;
    return null;
  }

  async signInWithDevEmail(email: string): Promise<AuthUser> {
    const trimmed = email.trim().toLowerCase();
    if (!isValidEmail(trimmed)) {
      throw new AuthError('INVALID_EMAIL', 'Please enter a valid email address.');
    }

    if (this.firebaseProvider?.getCurrentUser()) {
      await this.firebaseProvider.signOut();
    }
    await this.storage.setItem(DEV_EMAIL_STORAGE_KEY, trimmed);
    const user = makeDevUser(trimmed);
    this.currentUser = user;
    return user;
  }

  async signInWithGoogle(): Promise<AuthUser> {
    if (!this.firebaseProvider) {
      throw new AuthError(
        'FIREBASE_NOT_CONFIGURED',
        'Google Sign-In requires Firebase client configuration. Use Developer Quick Sign-In below for local/backend testing.'
      );
    }

    const fbUser = await this.firebaseProvider.signInWithGoogle();
    await this.storage.removeItem(DEV_EMAIL_STORAGE_KEY);
    this.currentUser = fbUser;
    return fbUser;
  }

  async signOut(): Promise<void> {
    await this.storage.removeItem(DEV_EMAIL_STORAGE_KEY);
    if (this.firebaseProvider) {
      await this.firebaseProvider.signOut();
    }
    this.currentUser = null;
  }

  async getAuthHeaders(forceRefresh: boolean): Promise<Record<string, string>> {
    if (this.firebaseProvider?.getCurrentUser()) {
      const token = await this.firebaseProvider.getIdToken(forceRefresh);
      return { Authorization: `Bearer ${token}` };
    }

    if (this.currentUser?.isDevMode) {
      return { 'X-User-Email': this.currentUser.email };
    }

    throw new AuthError('NOT_AUTHENTICATED', 'Please sign in to continue.');
  }
}
