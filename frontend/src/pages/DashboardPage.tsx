import React, { useState } from 'react';
import { useUser } from '../context/UserContext';
import { useAppContext } from '../context/AppContext';
import { useAccess } from '../context/AccessContext';
import SavingsScore from '../components/SavingsScore';
import Leaderboard from '../components/Leaderboard';
import '../styles/DashboardPage.css';

/* ── Password gate form (inline in guest card) ───────────────────────────── */
const GateForm: React.FC = () => {
  const { tryUnlock } = useAccess();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = tryUnlock(password);
    if (!ok) {
      setError(true);
      setPassword('');
    }
  };

  return (
    <div className="dashboard__gate">
      <form className="dashboard__gate-form" onSubmit={handleSubmit}>
        <input
          id="access-password"
          className={`dashboard__gate-input${error ? ' dashboard__gate-input--error' : ''}`}
          type="password"
          placeholder="Passwort"
          value={password}
          onChange={(e) => { setPassword(e.target.value); setError(false); }}
          autoFocus
          autoComplete="current-password"
          aria-label="Zugangscode eingeben"
        />
        <button className="dashboard__gate-btn" type="submit">
          Weiter
        </button>
      </form>
      {error && (
        <p className="dashboard__gate-error" role="alert">Falsches Passwort</p>
      )}
      <p className="dashboard__gate-hint">
        Privates Projekt – Passwort eingeben um fortzufahren
      </p>
    </div>
  );
};

/* ── Page ────────────────────────────────────────────────────────────────── */
const DashboardPage: React.FC = () => {
  const { user } = useUser();
  const { products, savingsSummary, error } = useAppContext();
  const { isUnlocked } = useAccess();

  if (!user) {
    return (
      <div className="dashboard dashboard--guest">
        <div className="dashboard__guest-card">
          <div className="dashboard__guest-icon">🥦</div>
          <h1 className="dashboard__guest-title">FoodSaver</h1>
          <p className="dashboard__guest-subtitle">
            Melde dich mit deinem Google-Konto an, um deine Lebensmittel zu verwalten und Verschwendung zu reduzieren.
          </p>

          {/* ── Password gate: shown until unlocked ─────────────────────── */}
          {!isUnlocked && <GateForm />}

          {/* ── Steps: shown after unlocking ────────────────────────────── */}
          {isUnlocked && (
            <div className="dashboard__guest-steps">
              <div className="dashboard__step">
                <span className="dashboard__step-num">1</span>
                <span>Mit Google anmelden (oben rechts)</span>
              </div>
              <div className="dashboard__step">
                <span className="dashboard__step-num">2</span>
                <span>Foto deiner Einkäufe hochladen</span>
              </div>
              <div className="dashboard__step">
                <span className="dashboard__step-num">3</span>
                <span>KI schätzt Ablaufdaten automatisch</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      {error && (
        <div className="dashboard__error" role="alert">
          {error}
        </div>
      )}

      <section className="dashboard__score-section">
        <SavingsScore products={products} savingsSummary={savingsSummary} />
      </section>

      <section className="dashboard__leaderboard-section">
        <Leaderboard />
      </section>
    </div>
  );
};

export default DashboardPage;
