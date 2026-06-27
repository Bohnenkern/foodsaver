/**
 * UserContext – provides authentication state throughout the application.
 *
 * Persists the JWT access token and user profile in localStorage so the
 * session survives page refreshes. Automatically clears on logout.
 */
import React, { createContext, useContext, useState, useCallback } from 'react';
import { authApi } from '../api/client';
import type { User } from '../types';

const TOKEN_KEY = 'foodsaver_access_token';
const USER_KEY  = 'foodsaver_user';

interface UserContextValue {
  user: User | null;
  userId: string | null;
  isLoading: boolean;
  error: string | null;
  /** Call this with the Google credential string from @react-oauth/google */
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => void;
}

const UserContext = createContext<UserContextValue | null>(null);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError]         = useState<string | null>(null);

  // Restore session from localStorage on first render
  const [user, setUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });

  const userId = user?.user_id ?? null;

  const loginWithGoogle = useCallback(async (credential: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const session = await authApi.googleLogin(credential);
      // Persist token so the Axios interceptor picks it up automatically
      localStorage.setItem(TOKEN_KEY, session.access_token);
      localStorage.setItem(USER_KEY,  JSON.stringify(session.user));
      setUser(session.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google login failed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
    setError(null);
  }, []);

  return (
    <UserContext.Provider value={{ user, userId, isLoading, error, loginWithGoogle, logout }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextValue => {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within a <UserProvider>');
  return ctx;
};
