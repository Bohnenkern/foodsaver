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
}

const ProductList: React.FC<ProductListProps> = ({ products, isLoading, onDelete }) => {
  if (isLoading) {
    return (
      <div className="product-list product-list--loading">
        <div className="product-list__spinner-ring" />
        <p>Loading your products…</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="product-list product-list--empty">
        <div className="product-list__empty-icon">🛒</div>
        <h3 className="product-list__empty-title">No products yet</h3>
        <p className="product-list__empty-text">
          Upload a photo of your groceries above to get started!
        </p>
      </div>
    );
  }

  return (
    <div className="product-list">
      <div className="product-list__header">
        <h2 className="product-list__title">Your Products</h2>
        <span className="product-list__count">{products.length} item{products.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="product-list__grid" role="list">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onDelete={onDelete}
          />
        ))}
      </div>
    </div>
  );
};

export default ProductList;
