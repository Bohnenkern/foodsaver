/**
 * Leaderboard – ranks all users by total_saved_eur.
 * Self-contained: fetches its own data on mount.
 * Shows: rank · avatar · name · saved € · items rescued
 */
import React, { useEffect, useState } from 'react';
import { leaderboardApi } from '../api/client';
import type { LeaderboardEntry } from '../types';
import '../styles/Leaderboard.css';

const MEDAL: Record<number, string> = { 1: 'gold', 2: 'silver', 3: 'bronze' };

function fmtEur(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

/** Abbreviate "Max Mustermann" → "M. M." for privacy */
function abbreviateName(name: string | null): string {
  if (!name) return 'Anonym';
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0].toUpperCase() + '.')
    .join(' ');
}

/** Initials fallback when no avatar is available */
function initials(name: string | null): string {
  if (!name) return '?';
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const Leaderboard: React.FC = () => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    leaderboardApi
      .list()
      .then(setEntries)
      .catch(() => setError('Leaderboard konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="leaderboard" aria-label="Leaderboard">
      <h2 className="leaderboard__title">Rangliste</h2>

      {loading && (
        <div className="leaderboard__state">
          <div className="leaderboard__spinner" aria-label="Lädt…" />
        </div>
      )}

      {error && !loading && (
        <p className="leaderboard__state leaderboard__state--error">{error}</p>
      )}

      {!loading && !error && entries.length === 0 && (
        <p className="leaderboard__state">Noch keine Daten vorhanden.</p>
      )}

      {!loading && !error && entries.length > 0 && (
        <ol className="leaderboard__list" role="list">
          {entries.map((entry) => {
            const medal = MEDAL[entry.rank];
            return (
              <li key={entry.user_id} className={`leaderboard__row${medal ? ` leaderboard__row--${medal}` : ''}`}>
                {/* Rank */}
                <span className={`leaderboard__rank${medal ? ` leaderboard__rank--${medal}` : ''}`}>
                  {entry.rank}
                </span>

                {/* Avatar */}
                {entry.avatar_url ? (
                  <img
                    className="leaderboard__avatar"
                    src={entry.avatar_url}
                    alt={entry.display_name ?? 'User'}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="leaderboard__avatar leaderboard__avatar--placeholder">
                    {initials(entry.display_name)}
                  </div>
                )}

                {/* Name – abbreviated for privacy: Max Mustermann → M. M. */}
                <span className="leaderboard__name">
                  {abbreviateName(entry.display_name)}
                </span>

                {/* Stats */}
                <div className="leaderboard__stats">
                  <span className="leaderboard__stat leaderboard__stat--saved">
                    €{fmtEur(entry.total_saved_eur)}
                  </span>
                  <span className="leaderboard__stat leaderboard__stat--rescued">
                    {entry.items_rescued} gerettet
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

export default Leaderboard;
