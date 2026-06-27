/**
 * UserContext – provides the active user_id throughout the application.
 *
 * The user_id is persisted to localStorage so it survives page refreshes.
 * This simulates a user session until real authentication is added.
 */
import React, { createContext, useContext, useState, useCallback } from 'react';
import { usersApi } from '../api/client';
import type { User } from '../types';

const STORAGE_KEY = 'foodsaver_user_id';

interface UserContextValue {
  user: User | null;
  userId: string | null;
  isLoading: boolean;
  error: string | null;
  login: (userId: string) => Promise<void>;
  logout: () => void;
}

const UserContext = createContext<UserContextValue | null>(null);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Restore from localStorage on first render
  const [userId, setUserId] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEY);
  });

  const login = useCallback(async (id: string) => {
    if (!id.trim()) {
      setError('User ID cannot be empty.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const loggedInUser = await usersApi.login(id.trim());
      setUser(loggedInUser);
      setUserId(loggedInUser.user_id);
      localStorage.setItem(STORAGE_KEY, loggedInUser.user_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setUserId(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return (
    <UserContext.Provider value={{ user, userId, isLoading, error, login, logout }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextValue => {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within a <UserProvider>');
  return ctx;
};
