import { Platform, TurboModuleRegistry } from 'react-native';
import { GoogleAuthProvider, signInWithCredential, type User as FirebaseUser } from 'firebase/auth';
import { GOOGLE_OAUTH_CLIENT_IDS, getFirebaseAuth } from '../config/firebaseConfig';
import { AuthError, type AuthUser, type FirebaseTokenProvider } from './authService';

let googleSigninConfigured = false;

function mapFirebaseUser(fbUser: FirebaseUser): AuthUser {
  const email = fbUser.email?.trim() || 'user@bolosplit.app';
  const rawName = fbUser.displayName?.trim() || email.split('@')[0] || 'BoloSplit User';
  const displayName = rawName.charAt(0).toUpperCase() + rawName.slice(1);

  return {
    uid: fbUser.uid,
    email,
    displayName,
    photoURL: fbUser.photoURL,
    isDevMode: false,
  };
}

function hasNativeGoogleSignInModule(): boolean {
  if (Platform.OS === 'web') return false;
  return TurboModuleRegistry.get('RNGoogleSignin') !== null;
}

/**
 * Firebase + Google Sign-In token provider matching iOS AuthService.swift.
 * Guards native RNGoogleSignin access so the app still runs Dev Quick Sign-In inside Expo Go.
 */
export class FirebaseGoogleAuthProvider implements FirebaseTokenProvider {
  async waitForAuthReady(): Promise<AuthUser | null> {
    const auth = getFirebaseAuth();
    await auth.authStateReady();
    return auth.currentUser ? mapFirebaseUser(auth.currentUser) : null;
  }

  getCurrentUser(): AuthUser | null {
    const user = getFirebaseAuth().currentUser;
    return user ? mapFirebaseUser(user) : null;
  }

  async getIdToken(forceRefresh: boolean): Promise<string> {
    const user = getFirebaseAuth().currentUser;
    if (!user) {
      throw new AuthError('NOT_AUTHENTICATED', 'Please sign in to continue.');
    }
    return user.getIdToken(forceRefresh);
  }

  async signInWithGoogle(): Promise<AuthUser> {
    if (!hasNativeGoogleSignInModule()) {
      throw new AuthError(
        'FIREBASE_NOT_CONFIGURED',
        'Google Sign-In requires a native Development Build (npx expo run:android or eas build). Use Developer Quick Sign-In below inside Expo Go.'
      );
    }

    const {
      GoogleSignin,
      isCancelledResponse,
      isErrorWithCode,
      isSuccessResponse,
      statusCodes,
    } = await import('@react-native-google-signin/google-signin');

    if (!googleSigninConfigured) {
      GoogleSignin.configure({
        webClientId: GOOGLE_OAUTH_CLIENT_IDS.webClientId,
        iosClientId: GOOGLE_OAUTH_CLIENT_IDS.iosClientId,
      });
      googleSigninConfigured = true;
    }

    try {
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      }

      const response = await GoogleSignin.signIn();
      if (isCancelledResponse(response)) {
        throw new AuthError('CANCELLED', 'Sign-In cancelled.');
      }

      const idToken = isSuccessResponse(response) ? response.data.idToken : null;
      if (!idToken) {
        throw new AuthError(
          'MISSING_GOOGLE_ID_TOKEN',
          'Google Sign-In did not return an ID token.'
        );
      }

      const auth = getFirebaseAuth();
      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);
      return mapFirebaseUser(userCredential.user);
    } catch (error) {
      if (error instanceof AuthError) {
        throw error;
      }
      if (isErrorWithCode(error)) {
        if (
          error.code === statusCodes.SIGN_IN_CANCELLED ||
          error.code === statusCodes.IN_PROGRESS
        ) {
          throw new AuthError('CANCELLED', 'Sign-In cancelled.');
        }
        if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          throw new Error('Google Play Services is unavailable or outdated on this device.');
        }
      }
      throw error;
    }
  }

  async signOut(): Promise<void> {
    if (hasNativeGoogleSignInModule()) {
      try {
        const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
        await GoogleSignin.signOut();
      } catch {
        // Ignore Google Sign-Out failures when no active native session exists.
      }
    }

    try {
      const auth = getFirebaseAuth();
      if (auth.currentUser) {
        await auth.signOut();
      }
    } catch {
      // Ignore Firebase sign-out cleanup failures.
    }
  }
}

export const firebaseAuthProvider = new FirebaseGoogleAuthProvider();
