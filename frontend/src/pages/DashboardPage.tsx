/**
 * DashboardPage – the main application view.
 */
import React, { useEffect, useState, useCallback } from 'react';
import { useUser } from '../context/UserContext';
import { useProducts } from '../hooks/useProducts';
import { itemsApi } from '../api/client';
import ImageUploader from '../components/ImageUploader';
import ProductList from '../components/ProductList';
import FloatingActionMenu from '../components/FloatingActionMenu';
import Modal from '../components/Modal';
import CameraView from '../components/CameraView';
import ChatModal from '../components/ChatModal';
import BarcodeScanner from '../components/BarcodeScanner';
import SavingsScore from '../components/SavingsScore';
import ItemFormModal from '../components/ItemFormModal';
import { scanBarcode } from '../api/barcodeApi';
import type { Product, ItemCreateManual, SavingsSummary } from '../types';
import '../styles/DashboardPage.css';

const DashboardPage: React.FC = () => {
  const { user } = useUser();
  const { products, isLoading, error, fetchProducts, addProducts, removeProduct, updateProductInList } = useProducts();

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraFile, setCameraFile] = useState<File | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | undefined>(undefined);
  const [savingsSummary, setSavingsSummary] = useState<SavingsSummary | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isBarcodeOpen, setIsBarcodeOpen] = useState(false);
  const [barcodeLoading, setBarcodeLoading] = useState(false);

  const fetchSavingsSummary = useCallback(async () => {
    try {
      const summary = await itemsApi.savingsSummary();
      setSavingsSummary(summary);
    } catch {
      // non-critical — score shows without backend data
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchProducts();
      fetchSavingsSummary();
    }
  }, [user, fetchProducts, fetchSavingsSummary]);

  const handleAnalysisComplete = (newProducts: Product[]) => {
    addProducts(newProducts);
    fetchSavingsSummary();
  };

  const handleConsume = async (id: number) => {
    await itemsApi.consume(id);
    removeProduct(id);
    fetchSavingsSummary();
  };

  const handleWaste = async (id: number) => {
    await itemsApi.waste(id);
    removeProduct(id);
    fetchSavingsSummary();
  };

  const handleConsumePartial = async (id: number, amount: number) => {
    const result = await itemsApi.consumePartial(id, amount);
    if (result.finalized || result.item === null) {
      removeProduct(id);
      fetchSavingsSummary();
    } else {
      updateProductInList(result.item);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setIsFormModalOpen(true);
  };

  const handleFormSave = async (data: ItemCreateManual) => {
    if (editingProduct) {
      const updated = await itemsApi.update(editingProduct.id, data);
      updateProductInList(updated);
    } else {
      const created = await itemsApi.create(data);
      addProducts([created]);
    }
    setIsFormModalOpen(false);
    setEditingProduct(undefined);
  };

  const handleFormClose = () => {
    setIsFormModalOpen(false);
    setEditingProduct(undefined);
  };

  const handleBarcodeDetected = async (code: string) => {
    setIsBarcodeOpen(false);
    setBarcodeLoading(true);
    try {
      const result = await scanBarcode(code);
      addProducts(result.items);
    } catch (err) {
      console.error('Barcode scan failed:', err);
    } finally {
      setBarcodeLoading(false);
    }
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
      {error && <div className="dashboard__error" role="alert">⚠️ {error}</div>}

      <section className="dashboard__score-section">
        <SavingsScore products={products} savingsSummary={savingsSummary} />
      </section>

      <section className="dashboard__list-section">
        <ProductList
          products={products}
          isLoading={isLoading}
          onDelete={removeProduct}
          onConsume={handleConsume}
          onWaste={handleWaste}
          onConsumePartial={handleConsumePartial}
          onEdit={handleEdit}
        />
      </section>

      <FloatingActionMenu
        onUploadPhoto={() => { setCameraFile(null); setIsUploadModalOpen(true); }}
        onTakePhoto={() => setIsCameraModalOpen(true)}
        onScanBarcode={() => setIsBarcodeOpen(true)}
        onAddManual={() => { setEditingProduct(undefined); setIsFormModalOpen(true); }}
      />

      <Modal isOpen={isUploadModalOpen} onClose={() => { setIsUploadModalOpen(false); setCameraFile(null); }}>
        <ImageUploader
          initialFile={cameraFile}
          onCancel={() => { setIsUploadModalOpen(false); setCameraFile(null); }}
          onAnalysisComplete={(p) => { handleAnalysisComplete(p); setIsUploadModalOpen(false); setCameraFile(null); }}
        />
      </Modal>

      <Modal isOpen={isCameraModalOpen} onClose={() => setIsCameraModalOpen(false)}>
        {isCameraModalOpen && (
          <CameraView
            onCancel={() => setIsCameraModalOpen(false)}
            onCapture={(file) => { setCameraFile(file); setIsCameraModalOpen(false); setIsUploadModalOpen(true); }}
          />
        )}
      </Modal>

      <Modal isOpen={isFormModalOpen} onClose={handleFormClose}>
        <ItemFormModal
          product={editingProduct}
          onSave={handleFormSave}
          onCancel={handleFormClose}
        />
      </Modal>

      {/* Barcode Scanner Modal */}
      <Modal isOpen={isBarcodeOpen} onClose={() => setIsBarcodeOpen(false)}>
        {isBarcodeOpen && (
          <BarcodeScanner
            onDetect={handleBarcodeDetected}
            onCancel={() => setIsBarcodeOpen(false)}
          />
        )}
      </Modal>

      {/* Barcode loading indicator */}
      {barcodeLoading && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: '1.1rem', gap: '0.75rem',
        }}>
          <span style={{ fontSize: '1.6rem' }}>🔍</span>
          Produkt wird gesucht…
        </div>
      )}

      {/* Chat Button */}
      <button
        className="chat-fab"
        onClick={() => setIsChatOpen((v) => !v)}
        aria-label="Chat öffnen"
        title="KI-Assistent"
      >
        💬
      </button>

      {isChatOpen && (
        <ChatModal
          onClose={() => setIsChatOpen(false)}
          onAgentActionCompleted={fetchProducts}
        />
      )}
    </div>
  );
};

export default DashboardPage;