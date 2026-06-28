/**
 * AccessContext – simple password gate for private access.
 *
 * The required password is read from VITE_ACCESS_PASSWORD at build time.
 * If the env var is empty/unset the gate is disabled (open to all).
 * Unlock state is persisted in sessionStorage so it survives page reloads
 * within the same browser session.
 */
import React, { createContext, useContext, useState, useCallback } from 'react';

const SESSION_KEY = 'fs_unlocked';
const REQUIRED_PW = import.meta.env.VITE_ACCESS_PASSWORD ?? '';

interface AccessContextValue {
  /** True when no password is required OR the correct password was entered. */
  isUnlocked: boolean;
  /**
   * Attempt to unlock the gate with the given password.
   * Returns true if successful, false if wrong password.
   */
  tryUnlock: (password: string) => boolean;
}

const AccessContext = createContext<AccessContextValue | null>(null);

export const useAccess = (): AccessContextValue => {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error('useAccess must be used within AccessProvider');
  return ctx;
};

export const AccessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(
    // Gate is open if: no password configured, or already unlocked this session
    !REQUIRED_PW || sessionStorage.getItem(SESSION_KEY) === '1'
  );

  const tryUnlock = useCallback((password: string): boolean => {
    if (password === REQUIRED_PW) {
      sessionStorage.setItem(SESSION_KEY, '1');
      setIsUnlocked(true);
      return true;
    }
    return false;
  }, []);

  return (
    <AccessContext.Provider value={{ isUnlocked, tryUnlock }}>
      {children}
    </AccessContext.Provider>
  );
};
