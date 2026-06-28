/**
 * UserSelector – Google SSO login button in the header.
 *
 * States:
 * - Not logged in: shows "Sign in with Google" button (via @react-oauth/google)
 * - Loading:       spinner while exchanging credential with backend
 * - Logged in:     avatar + display name + dropdown with logout
 */
import React, { useState } from 'react';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { useUser } from '../context/UserContext';
import { useAccess } from '../context/AccessContext';
import '../styles/UserSelector.css';

const UserSelector: React.FC = () => {
  const { user, isLoading, error, loginWithGoogle, logout } = useUser();
  const { isUnlocked } = useAccess();
  const [isOpen, setIsOpen] = useState(false);

  const handleGoogleSuccess = (response: CredentialResponse) => {
    if (response.credential) {
      void loginWithGoogle(response.credential);
    }
  };

  const handleGoogleError = () => {
    console.error('Google Sign-In failed');
  };

  // ── Logged in ──────────────────────────────────────────────────────────────
  if (user) {
    return (
      <div className="user-selector user-selector--active">
        <button
          id="user-avatar-btn"
          className="user-selector__avatar"
          onClick={() => setIsOpen((o) => !o)}
          aria-label="User menu"
          aria-expanded={isOpen}
        >
          {user.avatar_url ? (
            <img
              className="user-selector__avatar-img"
              src={user.avatar_url}
              alt={user.display_name ?? user.email}
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="user-selector__avatar-placeholder">👤</span>
          )}
          <span className="user-selector__avatar-name">
            {user.display_name ?? user.email}
          </span>
          <span className={`user-selector__chevron ${isOpen ? 'user-selector__chevron--up' : ''}`}>
            ▾
          </span>
        </button>

        {isOpen && (
          <div className="user-selector__dropdown" role="menu">
            <div className="user-selector__dropdown-info">
              <span className="user-selector__dropdown-label">Signed in as</span>
              <span className="user-selector__dropdown-email">{user.email}</span>
            </div>
            <button
              id="logout-btn"
              className="user-selector__logout-btn"
              role="menuitem"
              onClick={() => { logout(); setIsOpen(false); }}
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    );
  }

  // ── Loading ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="user-selector user-selector--loading">
        <div className="user-selector__spinner" />
        <span>Signing in…</span>
      </div>
    );
  }

  // ── Not logged in ──────────────────────────────────────────────────────────
  // Google button is only shown once the access gate is unlocked
  if (!isUnlocked) return null;

  return (
    <div className="user-selector">
      <div className="user-selector__google-wrapper">
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={handleGoogleError}
          theme="filled_black"
          shape="pill"
          size="medium"
          text="signin_with"
        />
      </div>
      {error && (
        <p className="user-selector__error" role="alert">{error}</p>
      )}
    </div>
  );
};

export default UserSelector;
