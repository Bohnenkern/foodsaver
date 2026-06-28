import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useUser } from './UserContext';
import { useProducts } from '../hooks/useProducts';
import { itemsApi } from '../api/client';
import { scanBarcode } from '../api/barcodeApi';
import type { Product, ItemCreateManual, SavingsSummary } from '../types';

interface AppContextValue {
  products: Product[];
  isLoading: boolean;
  error: string | null;
  savingsSummary: SavingsSummary | null;
  fetchProducts: () => void;
  addProducts: (ps: Product[]) => void;
  removeProduct: (id: number) => void;
  updateProductInList: (p: Product) => void;
  handleConsume: (id: number) => Promise<void>;
  handleWaste: (id: number) => Promise<void>;
  handleConsumePartial: (id: number, amount: number) => Promise<void>;
  handleEdit: (product: Product) => void;
  handleFormSave: (data: ItemCreateManual) => Promise<void>;
  handleFormClose: () => void;
  handleBarcodeDetected: (code: string) => Promise<void>;
  handleAnalysisComplete: (products: Product[]) => void;
  openUploadPhoto: () => void;
  openTakePhoto: () => void;
  openScanBarcode: () => void;
  openAddManual: () => void;
  isUploadModalOpen: boolean;
  setIsUploadModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCameraModalOpen: boolean;
  setIsCameraModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  cameraFile: File | null;
  setCameraFile: React.Dispatch<React.SetStateAction<File | null>>;
  isFormModalOpen: boolean;
  editingProduct: Product | undefined;
  isBarcodeOpen: boolean;
  setIsBarcodeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  barcodeLoading: boolean;
  isChatOpen: boolean;
  setIsChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const useAppContext = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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
    } catch { /* non-critical */ }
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

  const openUploadPhoto = () => { setCameraFile(null); setIsUploadModalOpen(true); };
  const openTakePhoto = () => setIsCameraModalOpen(true);
  const openScanBarcode = () => setIsBarcodeOpen(true);
  const openAddManual = () => { setEditingProduct(undefined); setIsFormModalOpen(true); };

  return (
    <AppContext.Provider value={{
      products, isLoading, error, savingsSummary,
      fetchProducts, addProducts, removeProduct, updateProductInList,
      handleConsume, handleWaste, handleConsumePartial,
      handleEdit, handleFormSave, handleFormClose,
      handleBarcodeDetected, handleAnalysisComplete,
      openUploadPhoto, openTakePhoto, openScanBarcode, openAddManual,
      isUploadModalOpen, setIsUploadModalOpen,
      isCameraModalOpen, setIsCameraModalOpen,
      cameraFile, setCameraFile,
      isFormModalOpen,
      editingProduct,
      isBarcodeOpen, setIsBarcodeOpen,
      barcodeLoading,
      isChatOpen, setIsChatOpen,
    }}>
      {children}
    </AppContext.Provider>
  );
};
