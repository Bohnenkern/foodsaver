/**
 * DashboardPage – the main application view.
 * Shows the image uploader (when a user is logged in) and the product list.
 */
import React, { useEffect } from 'react';
import { useUser } from '../context/UserContext';
import { useProducts } from '../hooks/useProducts';
import ImageUploader from '../components/ImageUploader';
import ProductList from '../components/ProductList';
import type { Product } from '../types';
import '../styles/DashboardPage.css';

const DashboardPage: React.FC = () => {
  const { userId } = useUser();
  const { products, isLoading, error, fetchProducts, addProducts, removeProduct } = useProducts();

  // Load products whenever the active user changes
  useEffect(() => {
    if (userId) {
      fetchProducts(userId);
    }
  }, [userId, fetchProducts]);

  const handleAnalysisComplete = (newProducts: Product[]) => {
    addProducts(newProducts);
  };

  const handleDelete = (productId: number) => {
    if (userId) {
      removeProduct(productId, userId);
    }
  };

  // ── Not logged in ──────────────────────────────────────────────────────────
  if (!userId) {
    return (
      <div className="dashboard dashboard--guest">
        <div className="dashboard__guest-card">
          <div className="dashboard__guest-icon">🥦</div>
          <h1 className="dashboard__guest-title">Welcome to FoodSaver</h1>
          <p className="dashboard__guest-subtitle">
            Sign in with any User ID (top right) to track your groceries and reduce food waste.
          </p>
          <div className="dashboard__guest-steps">
            <div className="dashboard__step">
              <span className="dashboard__step-num">1</span>
              <span>Enter a User ID in the header</span>
            </div>
            <div className="dashboard__step">
              <span className="dashboard__step-num">2</span>
              <span>Upload a photo of your groceries</span>
            </div>
            <div className="dashboard__step">
              <span className="dashboard__step-num">3</span>
              <span>AI estimates expiry dates for you</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Logged in ──────────────────────────────────────────────────────────────
  return (
    <div className="dashboard">
      {error && (
        <div className="dashboard__error" role="alert">
          ⚠️ {error}
        </div>
      )}

      <section className="dashboard__upload-section">
        <ImageUploader userId={userId} onAnalysisComplete={handleAnalysisComplete} />
      </section>

      <section className="dashboard__list-section">
        <ProductList
          products={products}
          isLoading={isLoading}
          onDelete={handleDelete}
        />
      </section>
    </div>
  );
};

export default DashboardPage;
