import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import type { Auth, Persistence } from 'firebase/auth';

/**
 * Firebase Web/Client SDK configuration matching Firebase project `bolosplit-274e0`
 * (sourced from google-services.json and iOS REVERSED_CLIENT_ID).
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCMLGAAgwS2gi38ZJhzcWl_bNx6ry-fqZc',
  authDomain: 'bolosplit-274e0.firebaseapp.com',
  projectId: 'bolosplit-274e0',
  storageBucket: 'bolosplit-274e0.firebasestorage.app',
  messagingSenderId: '675271305857',
  appId: '1:675271305857:android:484a60a734a5e446bebb80',
} as const;

export const GOOGLE_OAUTH_CLIENT_IDS = {
  webClientId: '675271305857-0fl063lqmvk8ccvb6kqi5epth541o37q.apps.googleusercontent.com',
  iosClientId: '675271305857-02l79oeujr97qvu7cjsgt3d68opve4r2.apps.googleusercontent.com',
} as const;

let cachedAuth: Auth | null = null;

export function getFirebaseApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);
}

/**
 * Returns the singleton Firebase Auth instance configured with AsyncStorage
 * persistence on native so signed-in sessions survive app restarts.
 */
export function getFirebaseAuth(): Auth {
  if (cachedAuth) {
    return cachedAuth;
  }

  const app = getFirebaseApp();
  if (Platform.OS === 'web') {
    cachedAuth = firebaseAuth.getAuth(app);
    return cachedAuth;
  }

  try {
    // getReactNativePersistence is exported from @firebase/auth RN entry at runtime.
    const rnAuth = firebaseAuth as typeof firebaseAuth & {
      getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
    };
    const persistence = rnAuth.getReactNativePersistence?.(AsyncStorage);
    cachedAuth = persistence
      ? firebaseAuth.initializeAuth(app, { persistence })
      : firebaseAuth.getAuth(app);
  } catch {
    // Fast Refresh or hot reload may call initializeAuth more than once.
    cachedAuth = firebaseAuth.getAuth(app);
  }

  return cachedAuth;
}
