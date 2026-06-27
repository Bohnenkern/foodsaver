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

// ── SVG Illustrations ────────────────────────────────────────────────────────

const LevelIllustration: React.FC<{ levelIndex: number }> = ({ levelIndex }) => {
  // Five stages of a growing plant — simple inline SVGs
  const illustrations = [
    // 0 – Seed
    <svg key={0} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="40" cy="58" rx="16" ry="8" fill="#3d2b1f" opacity="0.6"/>
      <ellipse cx="40" cy="54" rx="9" ry="7" fill="#6b4c36"/>
      <ellipse cx="40" cy="52" rx="7" ry="5" fill="#8b6347"/>
    </svg>,
    // 1 – Sprout
    <svg key={1} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="40" cy="66" rx="16" ry="6" fill="#3d2b1f" opacity="0.5"/>
      <rect x="38.5" y="40" width="3" height="26" rx="1.5" fill="#4ade80" opacity="0.8"/>
      <ellipse cx="40" cy="38" rx="8" ry="6" fill="#4ade80" opacity="0.9" transform="rotate(-15 40 38)"/>
    </svg>,
    // 2 – Small plant
    <svg key={2} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="40" cy="68" rx="16" ry="5" fill="#3d2b1f" opacity="0.5"/>
      <rect x="38.5" y="34" width="3" height="34" rx="1.5" fill="#22c55e"/>
      <ellipse cx="30" cy="44" rx="11" ry="8" fill="#4ade80" transform="rotate(-20 30 44)"/>
      <ellipse cx="50" cy="38" rx="11" ry="8" fill="#4ade80" transform="rotate(20 50 38)"/>
      <ellipse cx="40" cy="32" rx="9" ry="7" fill="#86efac"/>
    </svg>,
    // 3 – Tree
    <svg key={3} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="40" cy="70" rx="18" ry="5" fill="#3d2b1f" opacity="0.5"/>
      <rect x="37" y="44" width="6" height="28" rx="3" fill="#92400e"/>
      <circle cx="40" cy="32" r="20" fill="#16a34a"/>
      <circle cx="28" cy="38" r="12" fill="#22c55e"/>
      <circle cx="52" cy="36" r="13" fill="#22c55e"/>
      <circle cx="40" cy="24" r="14" fill="#4ade80"/>
    </svg>,
    // 4 – Globe with leaf
    <svg key={4} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="42" r="26" fill="#1d4ed8" opacity="0.7"/>
      <circle cx="40" cy="42" r="26" fill="url(#globe-grad)" opacity="0.9"/>
      <ellipse cx="32" cy="38" rx="10" ry="14" fill="#16a34a" opacity="0.8" transform="rotate(-10 32 38)"/>
      <ellipse cx="48" cy="46" rx="9" ry="12" fill="#16a34a" opacity="0.7" transform="rotate(15 48 46)"/>
      <path d="M40 16 C40 16 54 24 54 42" stroke="rgba(255,255,255,0.2)" strokeWidth="1" fill="none"/>
      <path d="M14 42 Q40 48 66 42" stroke="rgba(255,255,255,0.2)" strokeWidth="1" fill="none"/>
      <defs>
        <radialGradient id="globe-grad" cx="35%" cy="35%">
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.6"/>
          <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.2"/>
        </radialGradient>
      </defs>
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
        <div className="savings-score__hero-main">
          <p className="savings-score__hero-eyebrow">
            {isPositive ? 'Gerettete Lebensmittel im Wert von' : 'Bisher verschwendet'}
          </p>
          <p className="savings-score__hero-amount">
            {isPositive ? '+' : '–'}€{fmt(Math.abs(heroAmount))}
          </p>
          <p className="savings-score__hero-sub">
            Lvl {stats.level.index + 1} · {stats.level.name}
          </p>
        </div>
        <LevelIllustration levelIndex={stats.level.index} />
        <div className="savings-score__level-badge">
          <span className="savings-score__level-badge-text">{score} / 100 Punkte</span>
          <div className="savings-score__bar-wrap">
            <div className="savings-score__bar-fill" style={{ width: `${score}%` }} />
          </div>
        </div>
      </div>

      {/* ── Three metric cards ──────────────────────────────────────────────── */}
      <div className="savings-score__cards">
        <div className="savings-score__card savings-score__card--amber">
          <MetricIllustration type="meals" positive />
          <div className="savings-score__card-content">
            <span className="savings-score__card-value">{savingsSummary?.items_rescued ?? '–'}</span>
            <span className="savings-score__card-label">Lebensmittel gerettet</span>
            <span className="savings-score__card-sub">kurz vor Ablauf verbraucht</span>
          </div>
        </div>

        <div className="savings-score__card savings-score__card--blue">
          <MetricIllustration type="co2" positive />
          <div className="savings-score__card-content">
            <span className="savings-score__card-value">
              {savingsSummary ? `${savingsSummary.streak_weeks}w` : '–'}
            </span>
            <span className="savings-score__card-label">Streak ohne Waste</span>
            <span className="savings-score__card-sub">Wochen</span>
          </div>
        </div>

        <div className={`savings-score__card savings-score__card--${(savingsSummary?.items_wasted ?? 0) > 0 ? 'red' : 'green'}`}>
          <MetricIllustration type="savings" positive={(savingsSummary?.items_wasted ?? 0) === 0} />
          <div className="savings-score__card-content">
            <span className="savings-score__card-value">
              {savingsSummary ? savingsSummary.items_wasted : '–'}
            </span>
            <span className="savings-score__card-label">Weggeworfen</span>
            <span className="savings-score__card-sub">
              {savingsSummary && savingsSummary.total_wasted_eur > 0
                ? `€${fmt(savingsSummary.total_wasted_eur)} Verlust`
                : 'Artikel insgesamt'}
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

// Small inline SVG icons for metric cards
const MetricIllustration: React.FC<{ type: 'savings' | 'co2' | 'meals'; positive: boolean }> = ({ type, positive }) => {
  if (type === 'savings') {
    return (
      <svg className="savings-score__card-icon" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="18" fill={positive ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)'}/>
        <text x="20" y="26" textAnchor="middle" fontSize="18" fill={positive ? '#4ade80' : '#f87171'}>€</text>
        {positive
          ? <path d="M13 22 L20 14 L27 22" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" fill="none"/>
          : <path d="M13 16 L20 24 L27 16" stroke="#f87171" strokeWidth="2" strokeLinecap="round" fill="none"/>
        }
      </svg>
    );
  }
  if (type === 'co2') {
    return (
      <svg className="savings-score__card-icon" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="18" fill="rgba(96,165,250,0.15)"/>
        <ellipse cx="20" cy="23" rx="8" ry="6" fill="#60a5fa" opacity="0.7"/>
        <ellipse cx="15" cy="20" rx="6" ry="5" fill="#93c5fd" opacity="0.8"/>
        <ellipse cx="25" cy="19" rx="7" ry="5.5" fill="#93c5fd" opacity="0.8"/>
        <path d="M16 14 Q20 8 24 14" stroke="#60a5fa" strokeWidth="1.5" fill="none" opacity="0.6"/>
      </svg>
    );
  }
  return (
    <svg className="savings-score__card-icon" viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="18" fill="rgba(251,191,36,0.15)"/>
      <rect x="12" y="22" width="16" height="10" rx="2" fill="#fbbf24" opacity="0.8"/>
      <path d="M15 22 Q15 14 20 12 Q25 14 25 22" fill="#fcd34d" opacity="0.9"/>
      <rect x="17" y="26" width="6" height="6" rx="1" fill="#92400e" opacity="0.6"/>
    </svg>
  );
};

export default SavingsScore;
