import React from 'react';
import { useUser } from '../context/UserContext';
import { useAppContext } from '../context/AppContext';
import SavingsScore from '../components/SavingsScore';
import Leaderboard from '../components/Leaderboard';
import '../styles/DashboardPage.css';

const DashboardPage: React.FC = () => {
  const { user } = useUser();
  const { products, savingsSummary, error } = useAppContext();

  if (!user) {
    return (
      <div className="dashboard dashboard--guest">
        <div className="dashboard__guest-card">
          <div className="dashboard__guest-icon">🥦</div>
          <h1 className="dashboard__guest-title">FoodSaver</h1>
          <p className="dashboard__guest-subtitle">
            Melde dich mit deinem Google-Konto an, um deine Lebensmittel zu verwalten und Verschwendung zu reduzieren.
          </p>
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
