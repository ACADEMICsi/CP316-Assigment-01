import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  login as loginApi,
  logout as logoutApi,
  refreshSession,
  type UserSummary,
} from '../api/auth';
import { registerRefreshHandler, setAccessToken } from '../api/client';

interface AuthContextValue {
  user: UserSummary | null;
  initializing: boolean;
  login: (email: string, password: string) => Promise<UserSummary>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [initializing, setInitializing] = useState(true);
  const refreshPromiseRef = useRef<Promise<string | null> | null>(null);

  const performSilentRefresh = useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const promise = refreshSession()
      .then((res) => {
        setAccessToken(res.accessToken);
        setUser(res.user);
        return res.accessToken;
      })
      .catch(() => {
        setAccessToken(null);
        setUser(null);
        return null;
      })
      .finally(() => {
        refreshPromiseRef.current = null;
      });

    refreshPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    registerRefreshHandler(performSilentRefresh);
    let active = true;

    performSilentRefresh().finally(() => {
      if (active) setInitializing(false);
    });

    return () => {
      active = false;
      registerRefreshHandler(null);
    };
  }, [performSilentRefresh]);

  const login = useCallback(async (email: string, password: string): Promise<UserSummary> => {
    const res = await loginApi(email, password);
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutApi();
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, initializing, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
