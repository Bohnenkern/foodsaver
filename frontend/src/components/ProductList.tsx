/**
 * ProductList – renders the sorted list of product cards.
 * Shows an empty-state when there are no products.
 */
import React from 'react';
import type { Product } from '../types';
import ProductCard from './ProductCard';
import '../styles/ProductList.css';

interface ProductListProps {
  products: Product[];
  isLoading: boolean;
  onDelete?: (id: number) => void;
  onConsume?: (id: number) => void;
  onWaste?: (id: number) => void;
  onConsumePartial?: (id: number, amount: number) => void;
  onEdit?: (product: Product) => void;
}

const ProductList: React.FC<ProductListProps> = ({ products, isLoading, onDelete, onConsume, onWaste, onConsumePartial, onEdit }) => {
  if (isLoading) {
    return (
      <div className="product-list product-list--loading">
        <div className="product-list__spinner-ring" />
        <p>Lade deine Produkte...</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="product-list product-list--empty">
        <div className="product-list__empty-icon">🛒</div>
        <h3 className="product-list__empty-title">Noch keine Produkte</h3>
        <p className="product-list__empty-text">
          Lade ein Foto deiner Lebensmittel hoch, um loszulegen!
        </p>
      </div>
    );
  }

  return (
    <div className="product-list">
      <div className="product-list__header">
        <h2 className="product-list__title">Deine Produkte</h2>
        <span className="product-list__count">{products.length} {products.length === 1 ? 'Produkt' : 'Produkte'}</span>
      </div>
      <div className="product-list__grid" role="list">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onDelete={onDelete}
            onConsume={onConsume}
            onWaste={onWaste}
            onConsumePartial={onConsumePartial}
            onEdit={onEdit}
          />
        ))}
      </div>
    </div>
  );
};

export default ProductList;
