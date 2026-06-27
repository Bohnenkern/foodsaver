/**
 * useProducts – custom hook for fetching and managing user products.
 */
import { useState, useCallback } from 'react';
import { productsApi } from '../api/client';
import type { Product } from '../types';

interface UseProductsReturn {
  products: Product[];
  isLoading: boolean;
  error: string | null;
  fetchProducts: (userId: string) => Promise<void>;
  addProducts: (newProducts: Product[]) => void;
  removeProduct: (productId: number, userId: string) => Promise<void>;
}

export const useProducts = (): UseProductsReturn => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async (userId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await productsApi.list(userId);
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addProducts = useCallback((newProducts: Product[]) => {
    setProducts((prev) => {
      const merged = [...newProducts, ...prev];
      // Re-sort: soonest expiry first, null dates last
      return merged.sort((a, b) => {
        if (!a.estimated_expiry_date) return 1;
        if (!b.estimated_expiry_date) return -1;
        return a.estimated_expiry_date.localeCompare(b.estimated_expiry_date);
      });
    });
  }, []);

  const removeProduct = useCallback(async (productId: number, userId: string) => {
    try {
      await productsApi.delete(productId, userId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product');
    }
  }, []);

  return { products, isLoading, error, fetchProducts, addProducts, removeProduct };
};
