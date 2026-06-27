/**
 * Central Axios client.
 * All API calls go through this instance so the base URL is configured once.
 * The base URL is read from the Vite environment variable VITE_API_URL.
 */
import axios from 'axios';
import type { User, Product, ImageAnalysisResponse } from '../types';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 60_000, // 60 s – image analysis can take a while
  headers: {
    Accept: 'application/json',
  },
});

// ── Response interceptor – normalise errors ───────────────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const detail =
      error.response?.data?.detail ||
      error.message ||
      'An unknown error occurred';
    return Promise.reject(new Error(detail));
  }
);

// ── User API ──────────────────────────────────────────────────────────────────

export const usersApi = {
  /** Create or retrieve a user by user_id (simulated login). */
  login: async (userId: string, displayName?: string): Promise<User> => {
    const { data } = await apiClient.post<User>('/api/users/login', {
      user_id: userId,
      display_name: displayName ?? userId,
    });
    return data;
  },

  getUser: async (userId: string): Promise<User> => {
    const { data } = await apiClient.get<User>(`/api/users/${userId}`);
    return data;
  },
};

// ── Products API ──────────────────────────────────────────────────────────────

export const productsApi = {
  /** Fetch all products for a user, sorted by expiry date (backend handles sort). */
  list: async (userId: string): Promise<Product[]> => {
    const { data } = await apiClient.get<Product[]>('/api/products', {
      params: { user_id: userId },
    });
    return data;
  },

  delete: async (productId: number, userId: string): Promise<void> => {
    await apiClient.delete(`/api/products/${productId}`, {
      params: { user_id: userId },
    });
  },
};

// ── Images API ────────────────────────────────────────────────────────────────

export const imagesApi = {
  /**
   * Upload an image and run LLM analysis.
   * Returns the list of detected products sorted by expiry date.
   */
  analyze: async (userId: string, file: File): Promise<ImageAnalysisResponse> => {
    const form = new FormData();
    form.append('user_id', userId);
    form.append('file', file);

    const { data } = await apiClient.post<ImageAnalysisResponse>(
      '/api/images/analyze',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data;
  },
};

export default apiClient;
