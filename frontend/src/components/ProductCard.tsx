/**
 * ProductCard – compact list-row layout.
 * Status is communicated via left-border accent color.
 * Category emojis are kept; colored-circle status emojis are removed.
 */
import React from 'react';
import type { Product, ExpiryStatus } from '../types';
import '../styles/ProductCard.css';

interface ProductCardProps {
  product: Product;
  onDelete?: (id: number) => void;
  onConsume?: (id: number) => void;
  onWaste?: (id: number) => void;
  onConsumePartial?: (id: number, amount: number) => void;
  onEdit?: (product: Product) => void;
}

function getExpiryStatus(expiryDateStr: string | null): ExpiryStatus {
  if (!expiryDateStr) return 'unknown';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((new Date(expiryDateStr).getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) return 'critical';
  if (diffDays < 3) return 'critical';
  if (diffDays < 7) return 'warning';
  return 'ok';
}

function formatExpiryDate(dateStr: string | null): string {
  if (!dateStr) return '–';
  return new Date(dateStr).toLocaleDateString('de-DE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function getDaysLabel(dateStr: string | null): string {
  if (!dateStr) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((new Date(dateStr).getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0)  return `${Math.abs(diffDays)}d abgelaufen`;
  if (diffDays === 0) return 'Heute';
  if (diffDays === 1) return '1 Tag';
  return `${diffDays} Tage`;
}

const STATUS_LABELS: Record<ExpiryStatus, string> = {
  critical: 'Abgelaufen',
  warning:  'Bald ablaufend',
  ok:       'Frisch',
  unknown:  'Unbekannt',
};

const CATEGORY_ICONS: Record<string, string> = {
  // Grundkategorien
  dairy:          '🥛',
  milchprodukte:  '🥛',
  käse:           '🧀',
  eier:           '🥚',
  
  vegetables:     '🥦',
  gemüse:         '🥦',
  fruit:          '🍎',
  obst:           '🍎',
  
  meat:           '🥩',
  fleisch:        '🥩',
  wurst:          '🥓',
  aufschnitt:     '🥓',
  fisch:          '🐟',
  meeresfrüchte:  '🍤',
  
  bakery:         '🍞',
  bäckerei:       '🍞',
  backwaren:      '🥐',
  
  'canned goods': '🥫',
  konserven:      '🥫',
  
  drinks:         '🥤',
  getränke:       '🥤',
  alkohol:        '🍷',
  
  frozen:         '🧊',
  tiefkühl:       '🧊',
  
  // Erweiterte Kategorien
  süßigkeiten:    '🍫',
  snacks:         '🍿',
  chips:          '🥔',
  
  nudeln:         '🍝',
  pasta:          '🍝',
  reis:           '🍚',
  getreide:       '🌾',
  müsli:          '🥣',
  
  gewürze:        '🧂',
  soßen:          '🫙',
  aufstrich:      '🍯',
  marmelade:      '🍓',
  
  fertigprodukte: '🍱',
  fertiggerichte: '🍱',
  
  haushalt:       '🧻',
  drogerie:       '🧴',
  tiernahrung:    '🐾',
};

function getCategoryIcon(category: string | null): string {
  if (!category) return '🛒';
  return CATEGORY_ICONS[category.toLowerCase()] ?? '🛒';
}

const ProductCard: React.FC<ProductCardProps> = ({
  product, onDelete, onConsume, onWaste, onConsumePartial, onEdit,
}) => {
  const [partialAmount, setPartialAmount] = React.useState('');
  const [expanded, setExpanded] = React.useState(false);

  const status    = getExpiryStatus(product.expected_expiration_date);
  const daysLabel = getDaysLabel(product.expected_expiration_date);
  const expiryStr = formatExpiryDate(product.expected_expiration_date);
  const catIcon   = getCategoryIcon(product.category);

  return (
    <div className={`pc pc--${status}`} role="article">
      {/* ── Left: category icon ───────────────────────────────────────────── */}
      <div className="pc__icon" aria-hidden="true">{catIcon}</div>

      {/* ── Middle: name + meta ───────────────────────────────────────────── */}
      <div className="pc__body">
        <div className="pc__row pc__row--top">
          <span className="pc__name">{product.name}</span>
          <span className={`pc__days pc__days--${status}`}>{daysLabel}</span>
        </div>

        <div className="pc__row pc__row--sub">
          <span className="pc__meta">
            {[product.category, `${product.amount} ${product.unit}`, expiryStr]
              .filter(Boolean).join(' · ')}
          </span>
          <span className={`pc__badge pc__badge--${status}`}>
            {STATUS_LABELS[status]}
          </span>
        </div>

        {/* ── Price + Calories ──────────────────────────────────────────────── */}
        <div className="pc__row pc__row--stats">
          {product.price !== null && (
            <span className="pc__stat">€ {product.price.toFixed(2)}</span>
          )}
          {product.estimated_calories > 0 && (
            <span className="pc__stat">{product.estimated_calories} kcal</span>
          )}
        </div>

        {/* ── Partial consume ───────────────────────────────────────────────── */}
        {expanded && onConsumePartial && product.unit !== 'pcs' && (
          <div className="pc__partial">
            <input
              className="pc__partial-input"
              type="number"
              min="1"
              step="1"
              placeholder={`${product.unit} gegessen`}
              value={partialAmount}
              onChange={(e) => setPartialAmount(e.target.value)}
            />
            <button
              className="pc__partial-btn"
              onClick={() => {
                const amt = parseInt(partialAmount);
                if (amt > 0) { onConsumePartial(product.id, amt); setPartialAmount(''); }
              }}
            >
              Teilmenge buchen
            </button>
          </div>
        )}

        {/* ── Actions ───────────────────────────────────────────────────────── */}
        {expanded && (
          <div className="pc__actions">
            {onConsume && (
              <button className="pc__btn pc__btn--consume" onClick={() => onConsume(product.id)}>
                Aufgegessen
              </button>
            )}
            {onWaste && (
              <button className="pc__btn pc__btn--waste" onClick={() => onWaste(product.id)}>
                Weggeworfen
              </button>
            )}
            {onEdit && (
              <button className="pc__btn pc__btn--edit" onClick={() => onEdit(product)}>
                Bearbeiten
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Right: expand + delete ────────────────────────────────────────── */}
      <div className="pc__controls">
        <button
          className={`pc__expand${expanded ? ' pc__expand--open' : ''}`}
          onClick={() => setExpanded((v) => !v)}
          aria-label="Optionen anzeigen"
          title="Aktionen"
        >
          ···
        </button>
        {onDelete && (
          <button
            className="pc__delete"
            onClick={() => onDelete(product.id)}
            aria-label={`${product.name} löschen`}
            title="Löschen"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
