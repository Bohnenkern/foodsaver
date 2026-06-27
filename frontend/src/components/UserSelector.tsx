/**
 * UserSelector – simulates user login by letting the user type any string as their ID.
 * Displayed in the header. Persists via UserContext → localStorage.
 */
import React, { useState } from 'react';
import { useUser } from '../context/UserContext';
import '../styles/UserSelector.css';

const UserSelector: React.FC = () => {
  const { userId, user, isLoading, error, login, logout } = useUser();
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      await login(inputValue.trim());
      setInputValue('');
      setIsOpen(false);
    }
  };

  if (userId) {
    return (
      <div className="user-selector user-selector--active">
        <button
          id="user-avatar-btn"
          className="user-selector__avatar"
          onClick={() => setIsOpen((o) => !o)}
          aria-label="User menu"
        >
          <span className="user-selector__avatar-icon">👤</span>
          <span className="user-selector__avatar-name">
            {user?.display_name ?? userId}
          </span>
          <span className={`user-selector__chevron ${isOpen ? 'user-selector__chevron--up' : ''}`}>
            ▾
          </span>
        </button>

        {isOpen && (
          <div className="user-selector__dropdown" role="menu">
            <div className="user-selector__dropdown-info">
              <span className="user-selector__dropdown-label">Signed in as</span>
              <span className="user-selector__dropdown-userid">{userId}</span>
            </div>
            <button
              id="logout-btn"
              className="user-selector__logout-btn"
              onClick={() => { logout(); setIsOpen(false); }}
            >
              Switch User
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="user-selector">
      {isOpen ? (
        <form className="user-selector__form" onSubmit={handleSubmit}>
          <div className="user-selector__input-row">
            <input
              id="user-id-input"
              className={`user-selector__input ${error ? 'user-selector__input--error' : ''}`}
              type="text"
              placeholder="Enter your User ID…"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              autoFocus
              disabled={isLoading}
            />
            <button
              id="user-login-btn"
              className="user-selector__submit-btn"
              type="submit"
              disabled={isLoading || !inputValue.trim()}
            >
              {isLoading ? '…' : 'Go'}
            </button>
            <button
              className="user-selector__cancel-btn"
              type="button"
              onClick={() => setIsOpen(false)}
            >
              ✕
            </button>
          </div>
          {error && <p className="user-selector__error">{error}</p>}
        </form>
      ) : (
        <button
          id="open-login-btn"
          className="user-selector__trigger-btn"
          onClick={() => setIsOpen(true)}
        >
          <span>👤</span> Sign In
        </button>
      )}
    </div>
  );
};

export default UserSelector;
