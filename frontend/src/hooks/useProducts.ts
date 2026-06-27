/**
 * useProducts – custom hook for fetching and managing user products.
 * User identity comes from the JWT (handled by the API client interceptor),
 * so no userId parameter is needed in any call.
 */
import { useState, useCallback } from 'react';
import { productsApi } from '../api/client';
import type { Product } from '../types';

interface UseProductsReturn {
  products: Product[];
  isLoading: boolean;
  error: string | null;
  fetchProducts: () => Promise<void>;
  addProducts: (newProducts: Product[]) => void;
  removeProduct: (productId: number) => void;
  updateProductInList: (updated: Product) => void;
}

export const useProducts = (): UseProductsReturn => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await productsApi.list();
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
      return merged.sort((a, b) => {
        if (!a.expected_expiration_date) return 1;
        if (!b.expected_expiration_date) return -1;
        return a.expected_expiration_date.localeCompare(b.expected_expiration_date);
      });
    });
  }, []);

  const removeProduct = useCallback((productId: number) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  }, []);

  const updateProductInList = useCallback((updated: Product) => {
    setProducts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
  }, []);

  return { products, isLoading, error, fetchProducts, addProducts, removeProduct, updateProductInList };
};
