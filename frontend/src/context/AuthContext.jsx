import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'token';
const ROLE_KEY = 'role';
const USER_KEY = 'user';

/**
 * Decode the payload segment of a JWT without external dependencies.
 * @param {string} token
 * @returns {{ id?: string, role?: string, exp?: number } | null}
 */
function decodeJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenExpired(decoded) {
  if (!decoded || typeof decoded.exp !== 'number') return false;
  return decoded.exp * 1000 <= Date.now();
}

function loadInitialAuthState() {
  const storedToken = localStorage.getItem(TOKEN_KEY);
  if (!storedToken) {
    return { token: null, role: null, user: null };
  }

  const decoded = decodeJwtPayload(storedToken);
  if (!decoded || isTokenExpired(decoded)) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_KEY);
    return { token: null, role: null, user: null };
  }

  let storedUser = null;
  try {
    const rawUser = localStorage.getItem(USER_KEY);
    storedUser = rawUser ? JSON.parse(rawUser) : null;
  } catch {
    storedUser = null;
  }

  const role = decoded.role || localStorage.getItem(ROLE_KEY) || storedUser?.role || 'user';
  localStorage.setItem(ROLE_KEY, role);

  return {
    token: storedToken,
    role,
    user: storedUser || { id: decoded.id, role },
  };
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadInitialAuthState);

  const persistSession = useCallback((token, userData) => {
    const decoded = decodeJwtPayload(token);
    const resolvedRole = decoded?.role || userData?.role || 'user';
    const resolvedUser = userData
      ? { ...userData, role: resolvedRole }
      : { id: decoded?.id, role: resolvedRole };

    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(ROLE_KEY, resolvedRole);
    localStorage.setItem(USER_KEY, JSON.stringify(resolvedUser));

    setAuth({
      token,
      role: resolvedRole,
      user: resolvedUser,
    });
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const response = await api.post('/auth/login', { email, password });
      const { token, user } = response.data;
      persistSession(token, user);
      return response.data;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, password }) => {
      const response = await api.post('/auth/register', { name, email, password });
      const { token, user } = response.data;
      persistSession(token, user);
      return response.data;
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_KEY);
    setAuth({ token: null, role: null, user: null });
  }, []);

  const value = useMemo(
    () => ({
      token: auth.token,
      role: auth.role,
      user: auth.user,
      isAuthenticated: Boolean(auth.token),
      isAdmin: auth.role === 'admin',
      login,
      register,
      logout,
    }),
    [auth, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
