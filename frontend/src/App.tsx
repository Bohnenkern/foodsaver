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

const AppShell: React.FC = () => {
  const { user } = useUser();
  const {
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
    <Layout>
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
          💬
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
          background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: '1.1rem', gap: '0.75rem',
        }}>
          <span style={{ fontSize: '1.6rem' }}>🔍</span>
          Produkt wird gesucht…
        </div>
      )}
    </Layout>
  );
};

const App: React.FC = () => (
  <UserProvider>
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  </UserProvider>
);

export default App;
