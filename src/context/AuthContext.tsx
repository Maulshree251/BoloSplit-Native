import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppConfig } from '@/config/appConfig';
import { APIError } from '@/services/apiClient';
import { authService, ledgerService } from '@/services/appServices';
import { AuthError, type AuthUser } from '@/services/authService';
import type { BalanceSummary } from '@/types/models';

function isUnauthorizedApiError(error: unknown): error is APIError {
  return error instanceof APIError && error.kind === 'UNAUTHORIZED';
}

function formatDevAuthRejectedMessage(serverMessage: string): string {
  if (AppConfig.baseURL === AppConfig.productionBaseURL) {
    return 'Live server requires Google Sign-In (Development Build). Developer Quick Sign-In only works with a local backend via EXPO_PUBLIC_API_BASE_URL.';
  }
  return `${serverMessage} Make sure your local backend accepts X-User-Email dev headers.`;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isRestoring: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  devEmailInput: string;
  setDevEmailInput: (value: string) => void;
  balanceSummary: BalanceSummary | null;
  isVerifyingBackend: boolean;
  verificationError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithDevEmail: () => Promise<void>;
  signOut: () => Promise<void>;
  verifyAuthenticatedSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devEmailInput, setDevEmailInput] = useState('testuser@example.com');

  const [balanceSummary, setBalanceSummary] = useState<BalanceSummary | null>(null);
  const [isVerifyingBackend, setIsVerifyingBackend] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);

  const verifyAuthenticatedSession = useCallback(async () => {
    setIsVerifyingBackend(true);
    setVerificationError(null);
    try {
      const summary = await ledgerService.fetchBalances();
      setBalanceSummary(summary);
    } catch (error) {
      if (isUnauthorizedApiError(error) && authService.getCurrentUser()?.isDevMode) {
        await authService.signOut();
        setUser(null);
        setBalanceSummary(null);
        setVerificationError(null);
        setErrorMessage(formatDevAuthRejectedMessage(error.message));
        return;
      }
      setVerificationError(
        error instanceof Error ? error.message : 'Failed to reach backend.'
      );
    } finally {
      setIsVerifyingBackend(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const restored = await authService.restoreSession();
        if (!mounted) return;
        setUser(restored);
        if (restored) {
          void verifyAuthenticatedSession();
        }
      } finally {
        if (mounted) {
          setIsRestoring(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [verifyAuthenticatedSession]);

  const signInWithGoogle = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const signedIn = await authService.signInWithGoogle();
      setUser(signedIn);
      await verifyAuthenticatedSession();
    } catch (error) {
      if (error instanceof AuthError && error.code === 'CANCELLED') {
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : 'Google Sign-In failed.');
    } finally {
      setIsLoading(false);
    }
  }, [verifyAuthenticatedSession]);

  const signInWithDevEmail = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setVerificationError(null);
    try {
      const signedIn = await authService.signInWithDevEmail(devEmailInput);
      try {
        const summary = await ledgerService.fetchBalances();
        setBalanceSummary(summary);
        setUser(signedIn);
      } catch (error) {
        await authService.signOut();
        setBalanceSummary(null);
        throw isUnauthorizedApiError(error)
          ? new Error(formatDevAuthRejectedMessage(error.message))
          : error;
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Dev Sign-In failed.');
    } finally {
      setIsLoading(false);
    }
  }, [devEmailInput]);

  const signOut = useCallback(async () => {
    setErrorMessage(null);
    try {
      await authService.signOut();
      setUser(null);
      setBalanceSummary(null);
      setVerificationError(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Sign-Out failed.');
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isRestoring,
      isLoading,
      errorMessage,
      devEmailInput,
      setDevEmailInput,
      balanceSummary,
      isVerifyingBackend,
      verificationError,
      signInWithGoogle,
      signInWithDevEmail,
      signOut,
      verifyAuthenticatedSession,
    }),
    [
      user,
      isRestoring,
      isLoading,
      errorMessage,
      devEmailInput,
      balanceSummary,
      isVerifyingBackend,
      verificationError,
      signInWithGoogle,
      signInWithDevEmail,
      signOut,
      verifyAuthenticatedSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
