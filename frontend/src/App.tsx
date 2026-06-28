import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { UserProvider } from './context/UserContext';
import { AppProvider, useAppContext } from './context/AppContext';
import { useUser } from './context/UserContext';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import GroceriesPage from './pages/GroceriesPage';
import NotFoundPage from './pages/NotFoundPage';
import BottomNav from './components/BottomNav';
import Modal from './components/Modal';
import ImageUploader from './components/ImageUploader';
import CameraView from './components/CameraView';
import ItemFormModal from './components/ItemFormModal';
import BarcodeScanner from './components/BarcodeScanner';
import ChatModal from './components/ChatModal';
import { AccessProvider } from './context/AccessContext';

const AppShell: React.FC = () => {
  const { user } = useUser();
  const {
    savingsSummary,
    isUploadModalOpen, setIsUploadModalOpen,
    isCameraModalOpen, setIsCameraModalOpen,
    cameraFile, setCameraFile,
    isFormModalOpen, handleFormSave, handleFormClose, editingProduct,
    isBarcodeOpen, setIsBarcodeOpen,
    barcodeLoading,
    isChatOpen, setIsChatOpen,
    handleBarcodeDetected, handleAnalysisComplete,
    fetchProducts,
  } = useAppContext();

  return (
    <Layout streakDays={savingsSummary?.streak_days}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/groceries" element={<GroceriesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>

      {user && <BottomNav />}

      {/* Chat button — fixed bottom-right, visible on all pages */}
      {user && (
        <button
          className="chat-fab"
          onClick={() => setIsChatOpen((v) => !v)}
          aria-label="Chat öffnen"
          title="KI-Assistent"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </button>
      )}

      {isChatOpen && (
        <ChatModal onClose={() => setIsChatOpen(false)} onAgentActionCompleted={fetchProducts} />
      )}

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
        <ItemFormModal product={editingProduct} onSave={handleFormSave} onCancel={handleFormClose} />
      </Modal>

      <Modal isOpen={isBarcodeOpen} onClose={() => setIsBarcodeOpen(false)}>
        {isBarcodeOpen && (
          <BarcodeScanner onDetect={handleBarcodeDetected} onCancel={() => setIsBarcodeOpen(false)} />
        )}
      </Modal>

      {barcodeLoading && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(250,248,243,0.85)',
          backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--color-text-muted)', fontSize: '0.95rem', gap: '0.6rem',
          fontFamily: 'var(--font-sans)',
        }}>
          <div style={{
            width: 20, height: 20,
            border: '2px solid var(--color-border)',
            borderTopColor: 'var(--color-primary)',
            borderRadius: '50%',
            animation: 'spin 0.7s linear infinite',
          }} />
          Produkt wird gesucht…
        </div>
      )}
    </Layout>
  );
};

const App: React.FC = () => (
  <UserProvider>
    <BrowserRouter>
      <AccessProvider>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </AccessProvider>
    </BrowserRouter>
  </UserProvider>
);

export default App;
