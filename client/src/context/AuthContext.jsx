import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/authApi';
import { TOKEN_KEY, onUnauthorized } from '../api/client';

/**
 * Global auth state (React Context, as planned in the architecture).
 *
 * status:
 *   'checking'        → validating a saved token on first load
 *   'authenticated'   → user is logged in
 *   'anonymous'       → no valid session
 *
 * The token lives in localStorage so the session survives refreshes and
 * browser restarts; the server sets it to expire after 7 days (SSS-2).
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() =>
    localStorage.getItem(TOKEN_KEY) ? 'checking' : 'anonymous'
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setStatus('anonymous');
  }, []);

  const startSession = useCallback(({ token, user: nextUser }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(nextUser);
    setStatus('authenticated');
    return nextUser;
  }, []);

  // Any 401 from the API (expired token) ends the session
  useEffect(() => onUnauthorized(logout), [logout]);

  // Restore an existing session on page load
  useEffect(() => {
    if (status !== 'checking') return;
    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch(() => !cancelled && logout());
    return () => {
      cancelled = true;
    };
  }, [status, logout]);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated',
      login: async (credentials) => startSession(await authApi.login(credentials)),
      register: async (details) => startSession(await authApi.register(details)),
      /** Saves profile/plan settings and updates every component reading `user`. */
      updateProfile: async (changes) => {
        const updated = await authApi.updateMe(changes);
        setUser(updated);
        return updated;
      },
      logout,
    }),
    [user, status, startSession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
