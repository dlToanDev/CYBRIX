import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, apiFetch } from '../api/client';

export interface CurrentUser {
  id: string;
  username: string;
  role: 'ADMIN' | 'STAFF' | 'CUSTOMER' | string;
  permissions: string[];
}

export interface AuthState {
  user: CurrentUser | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  can: (code: string) => boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth phải nằm trong AuthProvider');
  return v;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('loading');

  useEffect(() => {
    apiFetch<{ user: CurrentUser }>('/auth/me')
      .then((r) => {
        setUser(r.user);
        setStatus('authenticated');
      })
      .catch(() => setStatus('anonymous'));
  }, []);

  useEffect(() => {
    // Phiên hết hạn ở bất kỳ request nào → về trạng thái chưa đăng nhập.
    return qc.getQueryCache().subscribe((e) => {
      const err = e.query.state.error;
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setStatus('anonymous');
      }
    });
  }, [qc]);

  const login = useCallback(async (username: string, password: string) => {
    const r = await apiFetch<{ user: CurrentUser }>('/auth/login', { method: 'POST', json: { username, password } });
    setUser(r.user);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      qc.clear();
      setUser(null);
      setStatus('anonymous');
    }
  }, [qc]);

  const value = useMemo<AuthState>(
    () => ({ user, status, can: (code) => !!user?.permissions.includes(code), login, logout }),
    [user, status, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
