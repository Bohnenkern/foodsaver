import React, { useState, useEffect } from 'react';
import type { Product, ItemCreateManual } from '../types';
import '../styles/ItemFormModal.css';

interface ItemFormModalProps {
  /** If provided, form is in edit mode with prefilled values */
  product?: Product;
  onSave: (data: ItemCreateManual) => Promise<void>;
  onCancel: () => void;
}

const EMPTY: ItemCreateManual = {
  name: '',
  category: null,
  expected_expiration_date: null,
  amount: 1,
  unit: 'pcs',
  estimated_calories: 0,
  price: null,
};

const ItemFormModal: React.FC<ItemFormModalProps> = ({ product, onSave, onCancel }) => {
  const [form, setForm] = useState<ItemCreateManual>(EMPTY);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name,
        category: product.category,
        expected_expiration_date: product.expected_expiration_date,
        amount: product.amount,
        unit: product.unit,
        estimated_calories: product.estimated_calories,
        price: product.price,
      });
    } else {
      setForm(EMPTY);
    }
  }, [product]);

  const set = (field: keyof ItemCreateManual, value: string | number | null) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name ist erforderlich.'); return; }
    setIsSaving(true);
    setError(null);
    try {
      await onSave(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern.');
      setIsSaving(false);
    }
  };

  const isEdit = Boolean(product);

  return (
    <form className="item-form" onSubmit={handleSubmit} noValidate>
      <h2 className="item-form__title">{isEdit ? 'Produkt bearbeiten' : 'Produkt hinzufügen'}</h2>

      <div className="item-form__grid">
        <label className="item-form__label item-form__label--full">
          Name *
          <input
            className="item-form__input"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="z.B. Joghurt"
            required
          />
        </label>

        <label className="item-form__label">
          Kategorie
          <input
            className="item-form__input"
            value={form.category ?? ''}
            onChange={(e) => set('category', e.target.value || null)}
            placeholder="z.B. Milchprodukte"
          />
        </label>

        <label className="item-form__label">
          Ablaufdatum
          <input
            className="item-form__input"
            type="date"
            value={form.expected_expiration_date ?? ''}
            onChange={(e) => set('expected_expiration_date', e.target.value || null)}
          />
        </label>

        <label className="item-form__label">
          Menge
          <input
            className="item-form__input"
            type="number"
            min="1"
            step="1"
            value={form.amount}
            onChange={(e) => set('amount', parseInt(e.target.value) || 1)}
          />
        </label>

        <label className="item-form__label">
          Einheit
          <select
            className="item-form__input item-form__select"
            value={form.unit}
            onChange={(e) => set('unit', e.target.value as 'ml' | 'g' | 'pcs')}
          >
            <option value="pcs">Stück (pcs)</option>
            <option value="g">Gramm (g)</option>
            <option value="ml">Milliliter (ml)</option>
          </select>
        </label>

        <label className="item-form__label">
          Preis (€)
          <input
            className="item-form__input"
            type="number"
            min="0"
            step="0.01"
            value={form.price ?? ''}
            onChange={(e) => set('price', e.target.value ? parseFloat(e.target.value) : null)}
            placeholder="z.B. 1.99"
          />
        </label>

        <label className="item-form__label">
          Kalorien (kcal)
          <input
            className="item-form__input"
            type="number"
            min="0"
            value={form.estimated_calories}
            onChange={(e) => set('estimated_calories', parseInt(e.target.value) || 0)}
          />
        </label>
      </div>

      {error && <p className="item-form__error">{error}</p>}

      <div className="item-form__actions">
        <button type="button" className="item-form__btn item-form__btn--cancel" onClick={onCancel} disabled={isSaving}>
          Abbrechen
        </button>
        <button type="submit" className="item-form__btn item-form__btn--save" disabled={isSaving}>
          {isSaving ? 'Speichern…' : isEdit ? 'Speichern' : 'Hinzufügen'}
        </button>
      </div>
    </form>
  );
};

export default ItemFormModal;
