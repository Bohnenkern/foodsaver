/**
 * DashboardPage – the main application view.
 */
import React, { useEffect } from 'react';
import { useUser } from '../context/UserContext';
import { useProducts } from '../hooks/useProducts';
import ImageUploader from '../components/ImageUploader';
import ProductList from '../components/ProductList';
import SavingsScore from '../components/SavingsScore';
import type { Product } from '../types';
import '../styles/DashboardPage.css';

const DashboardPage: React.FC = () => {
  const { user } = useUser();
  const { products, isLoading, error, fetchProducts, addProducts, removeProduct } = useProducts();

  useEffect(() => {
    if (user) {
      fetchProducts();
    }
  }, [user, fetchProducts]);

  const handleAnalysisComplete = (newProducts: Product[]) => {
    addProducts(newProducts);
  };

  const handleDelete = (productId: number) => {
    removeProduct(productId);
  };

  // ── Not logged in ──────────────────────────────────────────────────────────
  if (!user) {
    return (
      <div className="dashboard dashboard--guest">
        <div className="dashboard__guest-card">
          <div className="dashboard__guest-icon">🥦</div>
          <h1 className="dashboard__guest-title">Welcome to FoodSaver</h1>
          <p className="dashboard__guest-subtitle">
            Sign in with your Google account to start tracking your groceries and reduce food waste.
          </p>
          <div className="dashboard__guest-steps">
            <div className="dashboard__step">
              <span className="dashboard__step-num">1</span>
              <span>Click "Sign in with Google" in the top right</span>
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
        <div className="dashboard__error" role="alert">⚠️ {error}</div>
      )}
      <section className="dashboard__score-section">
        <SavingsScore products={products} />
      </section>
      <section className="dashboard__upload-section">
        <ImageUploader onAnalysisComplete={handleAnalysisComplete} />
      </section>
      <section className="dashboard__list-section">
        <ProductList products={products} isLoading={isLoading} onDelete={handleDelete} />
      </section>
    </div>
  );
};

export default DashboardPage;
