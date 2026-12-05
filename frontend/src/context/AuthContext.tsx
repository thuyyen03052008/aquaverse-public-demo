import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AppMode, AuthUser, LoginData } from '../types/api';
import type { ToastItem } from '../types/domain';
import {
  checkBackendHealth,
  extractUserFromAuth,
  getAuthMe,
  loginUser,
  logoutUser,
  startBackendDemoSession,
} from '../api/auth';
import { ApiClientError, getApiBaseUrl, setApiBaseUrl, setCsrfToken } from '../api/client';
import { useLanguage } from './LanguageContext';

const MODE_STORAGE_KEY = 'aquaverse_app_mode';

interface AuthContextValue {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  apiBaseUrl: string;
  updateApiBaseUrl: (url: string) => void;
  user: AuthUser | null;
  authLoading: boolean;
  authError: string | null;
  refreshAuth: () => Promise<void>;
  signIn: (payload: LoginData) => Promise<boolean>;
  startDemoSession: () => Promise<boolean>;
  signOut: () => Promise<void>;
  testHealth: () => Promise<boolean>;
  toasts: ToastItem[];
  pushToast: (tone: ToastItem['tone'], message: string) => void;
  dismissToast: (id: string) => void;
  formatApiError: (err: unknown) => string;
  accountModalOpen: boolean;
  setAccountModalOpen: (open: boolean) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getInitialMode(): AppMode {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'connected' || saved === 'preview') {
      return saved;
    }
  }
  // If VITE_API_URL is explicitly configured for local FastAPI integration, default to connected;
  // otherwise start in clearly labeled Preview Mode.
  return import.meta.env.VITE_AQUAVERSE_CONNECTED_DEFAULT === 'true' || import.meta.env.VITE_API_URL ? 'connected' : 'preview';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const [mode, setModeState] = useState<AppMode>(getInitialMode);
  const [apiBaseUrl, setApiBaseUrlState] = useState<string>(getApiBaseUrl());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);

  const pushToast = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const formatApiError = useCallback(
    (err: unknown): string => {
      if (err instanceof ApiClientError) {
        const translated = t(err.info.code as Parameters<typeof t>[0]);
        return err.info.details ? `${translated} (${err.info.details})` : translated;
      }
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return t('error.network');
    },
    [t]
  );

  const setMode = useCallback((next: AppMode) => {
    // A preview/connected switch changes trust boundary: never retain user state.
    setUser(null);
    setCsrfToken(null);
    setModeState(next);
    setAuthError(null);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
    }
  }, []);

  const updateApiBaseUrl = useCallback((url: string) => {
    setUser(null);
    setCsrfToken(null);
    setApiBaseUrl(url);
    setApiBaseUrlState(getApiBaseUrl());
  }, []);

  const refreshAuth = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await getAuthMe(mode);
      setUser(extractUserFromAuth(res));
    } catch (err) {
      setUser(null);
      if (err instanceof ApiClientError && err.info.status === 401) {
        setAuthError(null);
      } else {
        setAuthError(formatApiError(err));
      }
    } finally {
      setAuthLoading(false);
    }
  }, [mode, formatApiError]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth, apiBaseUrl]);

  useEffect(() => {
    const expire = () => {
      setUser(null);
      setCsrfToken(null);
      setAuthError(t('auth.sessionExpired'));
      setAccountModalOpen(true);
    };
    window.addEventListener('aquaverse:session-expired', expire);
    return () => window.removeEventListener('aquaverse:session-expired', expire);
  }, [t]);

  const signIn = useCallback(
    async (payload: LoginData) => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await loginUser(mode, payload);
        setUser(extractUserFromAuth(res));
        pushToast('success', t('auth.loginSuccess'));
        return true;
      } catch (err) {
        const msg = formatApiError(err);
        setAuthError(msg);
        pushToast('error', msg);
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [mode, formatApiError, pushToast, t]
  );

  const startDemoSession = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await startBackendDemoSession(mode);
      setUser(extractUserFromAuth(res));
      pushToast('success', t('auth.loginSuccess'));
      return true;
    } catch (err) {
      const msg = formatApiError(err);
      setAuthError(msg);
      pushToast('error', msg);
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, [mode, formatApiError, pushToast, t]);

  const signOut = useCallback(async () => {
    try {
      await logoutUser(mode);
      setUser(null);
      pushToast('info', t('auth.logoutSuccess'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  }, [mode, formatApiError, pushToast, t]);

  const testHealth = useCallback(async () => {
    try {
      await checkBackendHealth();
      pushToast('success', t('mode.healthOk'));
      return true;
    } catch {
      pushToast('error', t('mode.healthFail'));
      return false;
    }
  }, [pushToast, t]);

  return (
    <AuthContext.Provider
      value={{
        mode,
        setMode,
        apiBaseUrl,
        updateApiBaseUrl,
        user,
        authLoading,
        authError,
        refreshAuth,
        signIn,
        startDemoSession,
        signOut,
        testHealth,
        toasts,
        pushToast,
        dismissToast,
        formatApiError,
        accountModalOpen,
        setAccountModalOpen,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
