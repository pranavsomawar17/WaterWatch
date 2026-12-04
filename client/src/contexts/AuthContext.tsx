import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  getAuthToken,
  getCachedUserRaw,
  setAuthToken,
  setCachedUserRaw,
} from '../lib/api';
import { setAppLanguage, SupportedLang } from '../i18n';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  hasRole: (...roles: AuthUser['role'][]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => getCachedUserRaw<AuthUser>());
  const [loading, setLoading] = useState<boolean>(true);

  const refreshMe = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setCachedUserRaw(null);
      setLoading(false);
      return;
    }

    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/me');
      setUser(res.user);
      setCachedUserRaw(res.user);
      const savedLang = localStorage.getItem('waterwatch_lang');
      if (!savedLang && res.user.preferredLanguage) {
        setAppLanguage(res.user.preferredLanguage as SupportedLang);
      }
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 403) {
        setAuthToken(null);
        setCachedUserRaw(null);
        setUser(null);
      }
      // If offline (status === 0), keep cached user session so field workers can work offline!
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setCachedUserRaw(res.user);
    setUser(res.user);
    if (!localStorage.getItem('waterwatch_lang') && res.user.preferredLanguage) {
      setAppLanguage(res.user.preferredLanguage as SupportedLang);
    }
    return res.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // even if offline, clear local session
    } finally {
      setAuthToken(null);
      setCachedUserRaw(null);
      setUser(null);
    }
  };

  const hasRole = useCallback(
    (...roles: AuthUser['role'][]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshMe, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
