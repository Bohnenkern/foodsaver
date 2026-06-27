/**
 * ProductCard – displays a single food product with expiry badge and delete button.
 *
 * Expiry badge colours:
 *  🔴 critical  – expires in < 3 days
 *  🟠 warning   – expires in < 7 days
 *  🟢 ok        – more than 7 days remaining
 *  ⚪ unknown   – no expiry date available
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
  const expiry = new Date(expiryDateStr);
  const diffDays = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'critical';
  if (diffDays < 3) return 'critical';
  if (diffDays < 7) return 'warning';
  return 'ok';
}

function formatExpiryDate(dateStr: string | null): string {
  if (!dateStr) return 'Unknown';
  const date = new Date(dateStr);
  return date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getDaysRemaining(dateStr: string | null): string {
  if (!dateStr) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(dateStr);
  const diffDays = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return `${Math.abs(diffDays)}d expired`;
  if (diffDays === 0) return 'Expires today';
  if (diffDays === 1) return '1 day left';
  return `${diffDays} days left`;
}

const STATUS_LABELS: Record<ExpiryStatus, string> = {
  critical: '🔴 Critical',
  warning:  '🟠 Soon',
  ok:       '🟢 Fresh',
  unknown:  '⚪ Unknown',
};

const CATEGORY_ICONS: Record<string, string> = {
  dairy:        '🥛',
  milchprodukte:'🥛',
  vegetables:   '🥦',
  gemüse:       '🥦',
  meat:         '🥩',
  fleisch:      '🥩',
  bakery:       '🍞',
  bäckerei:     '🍞',
  'canned goods':'🥫',
  konserven:    '🥫',
  fruit:        '🍎',
  obst:         '🍎',
  drinks:       '🥤',
  getränke:     '🥤',
  frozen:       '🧊',
  tiefkühl:     '🧊',
};

function getCategoryIcon(category: string | null): string {
  if (!category) return '🛒';
  return CATEGORY_ICONS[category.toLowerCase()] ?? '🛒';
}

const ProductCard: React.FC<ProductCardProps> = ({ product, onDelete, onConsume, onWaste, onConsumePartial, onEdit }) => {
  const [partialAmount, setPartialAmount] = React.useState<string>('');
  const status = getExpiryStatus(product.expected_expiration_date);
  const daysLabel = getDaysRemaining(product.expected_expiration_date);
  const expiryLabel = formatExpiryDate(product.expected_expiration_date);
  const categoryIcon = getCategoryIcon(product.category);

  return (
    <div className={`product-card product-card--${status}`} role="article">
      <div className="product-card__icon">{categoryIcon}</div>

      <div className="product-card__body">
        <div className="product-card__header">
          <h3 className="product-card__name">{product.name}</h3>
          <span className={`product-card__badge product-card__badge--${status}`}>
            {STATUS_LABELS[status]}
          </span>
        </div>

        {product.category && (
          <p className="product-card__category">{product.category}</p>
        )}

        <div className="product-card__expiry">
          <span className="product-card__expiry-date">📅 {expiryLabel}</span>
          {daysLabel && (
            <span className={`product-card__days product-card__days--${status}`}>
              {daysLabel}
            </span>
          )}
        </div>

        <div className="product-card__meta">
          <span className="product-card__meta-item">⚖️ {product.amount} {product.unit}</span>
          {product.price !== null && (
            <span className="product-card__meta-item">💶 {product.price.toFixed(2)} €</span>
          )}
          <span className="product-card__meta-item">🔥 {product.estimated_calories} kcal</span>
        </div>

        {/* ── Partial consume (only for g / ml) ─────────────────────────── */}
        {onConsumePartial && product.unit !== 'pcs' && (
          <div className="product-card__partial">
            <input
              className="product-card__partial-input"
              type="number"
              min="0.01"
              step="any"
              placeholder={`${product.unit} gegessen`}
              value={partialAmount}
              onChange={(e) => setPartialAmount(e.target.value)}
            />
            <button
              className="product-card__partial-btn"
              onClick={() => {
                const amt = parseFloat(partialAmount);
                if (amt > 0) { onConsumePartial(product.id, amt); setPartialAmount(''); }
              }}
            >
              Teilmenge
            </button>
          </div>
        )}

        {/* ── Action buttons ─────────────────────────────────────────────── */}
        <div className="product-card__actions">
          {onConsume && (
            <button className="product-card__action-btn product-card__action-btn--consume" onClick={() => onConsume(product.id)}>
              Aufgegessen
            </button>
          )}
          {onWaste && (
            <button className="product-card__action-btn product-card__action-btn--waste" onClick={() => onWaste(product.id)}>
              Weggeworfen
            </button>
          )}
          {onEdit && (
            <button className="product-card__action-btn product-card__action-btn--edit" onClick={() => onEdit(product)}>
              Bearbeiten
            </button>
          )}
        </div>
      </div>

      {onDelete && (
        <button
          className="product-card__delete-btn"
          onClick={() => onDelete(product.id)}
          aria-label={`Delete ${product.name}`}
          title="Remove product"
        >
          🗑
        </button>
      )}
    </div>
  );
};

export default ProductCard;
