import React from 'react';
import type { Product, SavingsSummary } from '../types';
import '../styles/SavingsScore.css';

interface SavingsScoreProps {
  products: Product[];
  savingsSummary: SavingsSummary | null;
}

// Baseline: average German household wastes ~30% of grocery value
const AVG_WASTE_RATE = 0.30;
// ~2.5 kg CO₂ per € of wasted food (rough average across food categories)
const CO2_PER_EUR_WASTED = 2.5;
// Approximate cost of one meal in € for the "meals saved" metric
const EUR_PER_MEAL = 3.0;

export interface SavingsStats {
  totalValue: number;
  wastedValue: number;
  wasteRate: number;
  savedVsAverage: number;
  co2SavedKg: number;
  mealsSaved: number;
  level: Level;
}

export interface Level {
  index: number;   // 0–4
  name: string;
  description: string;
}

const LEVELS: Level[] = [
  { index: 0, name: 'Fresh Start',                description: 'Willkommen im FoodSaver Game' },
  { index: 1, name: 'Habit Loading',              description: 'Gewohnheit entsteht, sieht man schon' },
  { index: 2, name: 'Waste Fighter',              description: 'Du bist im Flow' },
  { index: 3, name: 'Food Hero',                  description: 'Du kaufst smarter als die meisten' },
  { index: 4, name: 'Grandmaster: Zero Waste Legend', description: 'Absolute legend status' },
];

function getLevel(wasteRate: number, hasData: boolean): Level {
  if (!hasData) return LEVELS[0];
  // Lower waste rate = higher level
  if (wasteRate <= 0.05) return LEVELS[4];
  if (wasteRate <= 0.12) return LEVELS[3];
  if (wasteRate <= 0.20) return LEVELS[2];
  if (wasteRate <= 0.28) return LEVELS[1];
  return LEVELS[0];
}

// Score 0–100: 100 = zero waste, 0 = wasting everything
function getScore(wasteRate: number): number {
  return Math.round(Math.max(0, Math.min(100, (1 - wasteRate / AVG_WASTE_RATE) * 100)));
}

export function computeStats(products: Product[]): SavingsStats {
  const withPrice = products.filter((p) => p.price !== null);
  const totalValue = withPrice.reduce((sum, p) => sum + (p.price ?? 0), 0);
  const wastedValue = withPrice
    .filter((p) => p.status === 'wasted')
    .reduce((sum, p) => sum + (p.price ?? 0), 0);

  const wasteRate = totalValue > 0 ? wastedValue / totalValue : 0;
  const avgWouldWaste = totalValue * AVG_WASTE_RATE;
  const savedVsAverage = avgWouldWaste - wastedValue;
  const co2SavedKg = Math.max(0, (avgWouldWaste - wastedValue) * CO2_PER_EUR_WASTED);

  // Meals saved = value of near-expiry products that were NOT wasted
  const mealsSaved = withPrice
    .filter((p) => p.status !== 'wasted' && isNearExpiry(p.expected_expiration_date))
    .reduce((sum, p) => sum + (p.price ?? 0), 0) / EUR_PER_MEAL;

  const hasData = withPrice.length > 0;
  const level = getLevel(wasteRate, hasData);

  return { totalValue, wastedValue, wasteRate, savedVsAverage, co2SavedKg, mealsSaved: Math.round(mealsSaved), level };
}

function isNearExpiry(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(dateStr);
  const diffDays = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= 7;
}

function fmt(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

const LevelIllustration: React.FC<{ levelIndex: number }> = ({ levelIndex }) => {
  const illustrations = [
    // 0 – Seed: round seed on soil
    <svg key={0} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="12" y="50" width="40" height="5" rx="2.5" fill="rgba(255,255,255,0.15)"/>
      <ellipse cx="32" cy="42" rx="10" ry="12" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5"/>
      <path d="M32 34 Q36 30 32 26 Q28 30 32 34Z" fill="rgba(255,255,255,0.5)"/>
    </svg>,
    // 1 – Sprout: stem + two small leaves
    <svg key={1} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="12" y="52" width="40" height="4" rx="2" fill="rgba(255,255,255,0.15)"/>
      <line x1="32" y1="52" x2="32" y2="28" stroke="rgba(255,255,255,0.5)" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M32 40 Q20 36 22 26 Q32 30 32 40Z" fill="rgba(255,255,255,0.35)"/>
      <path d="M32 34 Q44 30 42 20 Q32 24 32 34Z" fill="rgba(255,255,255,0.5)"/>
    </svg>,
    // 2 – Plant: stem + three leaves
    <svg key={2} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="53" width="44" height="4" rx="2" fill="rgba(255,255,255,0.15)"/>
      <line x1="32" y1="53" x2="32" y2="20" stroke="rgba(255,255,255,0.5)" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M32 46 Q16 42 18 30 Q32 34 32 46Z" fill="rgba(255,255,255,0.3)"/>
      <path d="M32 36 Q48 32 46 20 Q32 24 32 36Z" fill="rgba(255,255,255,0.45)"/>
      <path d="M32 26 Q20 20 22 10 Q32 14 32 26Z" fill="rgba(255,255,255,0.6)"/>
    </svg>,
    // 3 – Tree: trunk + round layered crown
    <svg key={3} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="12" y="54" width="40" height="4" rx="2" fill="rgba(255,255,255,0.15)"/>
      <rect x="29" y="38" width="6" height="18" rx="3" fill="rgba(255,255,255,0.35)"/>
      <circle cx="32" cy="30" r="14" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.3)" strokeWidth="1"/>
      <circle cx="32" cy="28" r="11" fill="rgba(255,255,255,0.3)"/>
      <circle cx="32" cy="24" r="8" fill="rgba(255,255,255,0.5)"/>
    </svg>,
    // 4 – Trophy: cup + star
    <svg key={4} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="22" y="52" width="20" height="4" rx="2" fill="rgba(255,255,255,0.4)"/>
      <rect x="27" y="42" width="10" height="10" rx="1" fill="rgba(255,255,255,0.3)"/>
      <path d="M18 16 H46 L42 36 Q32 42 22 36 Z" fill="rgba(255,255,255,0.25)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" strokeLinejoin="round"/>
      <path d="M18 16 Q10 16 10 24 Q10 32 22 34" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <path d="M46 16 Q54 16 54 24 Q54 32 42 34" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <path d="M32 18 L33.5 23 H38.5 L34.5 26 L36 31 L32 28 L28 31 L29.5 26 L25.5 23 H30.5 Z" fill="rgba(255,255,255,0.7)"/>
    </svg>,
  ];
  return <div className="savings-score__illustration">{illustrations[levelIndex]}</div>;
};

// ── Component ────────────────────────────────────────────────────────────────

const SavingsScore: React.FC<SavingsScoreProps> = ({ products, savingsSummary }) => {
  const stats = computeStats(products);
  const score = getScore(stats.wasteRate);

  // Hero shows real backend total_saved_eur; fall back to computed estimate while loading
  const heroAmount = savingsSummary?.total_saved_eur ?? stats.savedVsAverage;
  const isPositive = heroAmount >= 0;

  return (
    <div className="savings-score">
      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <div className={`savings-score__hero savings-score__hero--${isPositive ? 'green' : 'red'}`}>
        <div className="savings-score__hero-top">
          <div className="savings-score__hero-main">
            <p className="savings-score__hero-eyebrow">
              {isPositive ? 'Gerettete Lebensmittel im Wert von' : 'Bisher verschwendet'}
            </p>
            <p className="savings-score__hero-amount">
              {isPositive ? '+' : '–'}€{fmt(Math.abs(heroAmount))}
            </p>
          </div>
          <div className="savings-score__hero-aside">
            <LevelIllustration levelIndex={stats.level.index} />
            <span className="savings-score__hero-aside-label">{stats.level.name}</span>
          </div>
        </div>
        <div className="savings-score__level-badge">
          <span className="savings-score__level-badge-text">{stats.level.name}</span>
          <div className="savings-score__bar-wrap">
            <div className="savings-score__bar-fill" style={{ width: `${score}%` }} />
          </div>
        </div>
      </div>

      {/* ── Three metric cards ──────────────────────────────────────────────── */}
      <div className="savings-score__cards">
        <div className="savings-score__card savings-score__card--green">
          <svg className="savings-score__card-icon" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          <div className="savings-score__card-content">
            <span className="savings-score__card-value">{savingsSummary?.items_rescued ?? '–'}</span>
            <span className="savings-score__card-label">Gerettet</span>
            <span className="savings-score__card-sub">vor Ablauf verbraucht</span>
          </div>
        </div>

        <div className={`savings-score__card savings-score__card--${(savingsSummary?.items_wasted ?? 0) > 0 ? 'red' : 'green'}`}>
          <svg className="savings-score__card-icon" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14H6L5 6" />
            <path d="M10 11v6M14 11v6" />
          </svg>
          <div className="savings-score__card-content">
            <span className="savings-score__card-value">
              {savingsSummary ? savingsSummary.items_wasted : '–'}
            </span>
            <span className="savings-score__card-label">Weggeworfen</span>
            <span className="savings-score__card-sub">
              {savingsSummary && savingsSummary.total_wasted_eur > 0
                ? `€${fmt(savingsSummary.total_wasted_eur)} Verlust`
                : 'kein Verlust'}
            </span>
          </div>
        </div>
      </div>

      {!savingsSummary && products.length === 0 && (
        <p className="savings-score__empty">
          Scanne Produkte, um deinen Score zu sehen.
        </p>
      )}
    </div>
  );
};

export default SavingsScore;
