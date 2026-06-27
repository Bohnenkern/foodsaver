import React, { useEffect } from 'react';
import { useUser } from '../context/UserContext';
import { useProducts } from '../hooks/useProducts';
import ImageUploader from '../components/ImageUploader';
import ProductList from '../components/ProductList';
import FloatingActionMenu from '../components/FloatingActionMenu';
import Modal from '../components/Modal';
import CameraView from '../components/CameraView';
import ChatModal from '../components/ChatModal';
import BarcodeScanner from '../components/BarcodeScanner';
import SavingsScore from '../components/SavingsScore';
import { scanBarcode } from '../api/barcodeApi';
import type { Product } from '../types';
import '../styles/DashboardPage.css';

const DashboardPage: React.FC = () => {
  const { user } = useUser();
  const { products, isLoading, error, fetchProducts, addProducts, removeProduct } = useProducts();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = React.useState(false);
  const [cameraFile, setCameraFile] = React.useState<File | null>(null);
  const [isChatOpen, setIsChatOpen] = React.useState(false);
  const [isBarcodeOpen, setIsBarcodeOpen] = React.useState(false);
  const [barcodeLoading, setBarcodeLoading] = React.useState(false);

  useEffect(() => {
    if (user) {
      fetchProducts();
    }
  }, [user, fetchProducts]);

  const handleAnalysisComplete = (newProducts: Product[]) => {
    addProducts(newProducts);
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
      <section className="dashboard__list-section" style={{ maxWidth: '1000px', margin: '0 auto', width: '100%' }}>
      <section className="dashboard__score-section">
        <SavingsScore products={products} />
      </section>
      <section className="dashboard__upload-section">
        <ImageUploader onAnalysisComplete={handleAnalysisComplete} />
      </section>
        <ProductList products={products} isLoading={isLoading} onDelete={handleDelete} />
      </section>

      <FloatingActionMenu
        onUploadPhoto={() => { setCameraFile(null); setIsModalOpen(true); }}
        onTakePhoto={() => { setIsCameraModalOpen(true); }}
        onScanBarcode={() => { setIsBarcodeOpen(true); }}
      />

      {/* Upload/Preview Modal */}
      <Modal isOpen={isModalOpen} onClose={() => { setIsModalOpen(false); setCameraFile(null); }}>
        <ImageUploader 
          initialFile={cameraFile}
          onCancel={() => { setIsModalOpen(false); setCameraFile(null); }}
          onAnalysisComplete={(p) => { 
            handleAnalysisComplete(p); 
            setIsModalOpen(false); 
            setCameraFile(null); 
          }} 
        />
      </Modal>

      {/* Camera Modal */}
      <Modal isOpen={isCameraModalOpen} onClose={() => setIsCameraModalOpen(false)}>
        {isCameraModalOpen && (
          <CameraView 
            onCancel={() => setIsCameraModalOpen(false)}
            onCapture={(file) => {
              setCameraFile(file);
              setIsCameraModalOpen(false);
              setIsModalOpen(true);
            }}
          />
        )}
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
