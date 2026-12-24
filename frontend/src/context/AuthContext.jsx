import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { refreshSession, setAccessToken, setAuthFailureHandler, isServerWakingError, subscribeServerStatus } from '@/services/api.js';
import { authService } from '@/services/resources.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  // Restore the session on page load using the HttpOnly refresh cookie.
  // If the API is still waking up (free hosting cold start), keep waiting and try again once it is up,
  // instead of sending a logged-in user to the login page.
  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    const restore = () => refreshSession()
      .then((data) => { if (!cancelled) { setUser(data.user); setInitializing(false); } })
      .catch((err) => {
        if (cancelled) return;
        if (isServerWakingError(err)) {
          unsubscribe();
          unsubscribe = subscribeServerStatus((status) => { if (status === 'ok') { unsubscribe(); restore(); } });
          return;
        }
        setUser(null);
        setInitializing(false);
      });
    restore();
    return () => { cancelled = true; unsubscribe(); };
  }, []);

  useEffect(() => {
    setAuthFailureHandler(() => setUser(null));
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authService.login(credentials);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await authService.logout(); } catch { /* ignore network errors on logout */ }
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await authService.me();
    setUser(res.data);
    return res.data;
  }, []);

  const value = useMemo(() => ({ user, initializing, isAuthenticated: Boolean(user), login, logout, refreshUser }), [user, initializing, login, logout, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export { AuthContext };
