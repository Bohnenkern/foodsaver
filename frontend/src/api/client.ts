/**
 * Central Axios client.
 *
 * - Reads VITE_API_URL for the base URL (falls back to localhost:8000).
 * - Automatically attaches the Bearer JWT from localStorage to every request.
 * - Normalises all API errors into a consistent Error object.
 */
import axios from 'axios';
import type {
  AuthSession, Product, ImageAnalysisResponse,
  SavingsSummary, ItemCreateManual, ConsumePartialResponse, LeaderboardEntry,
} from '../types';

// ── Axios instance ────────────────────────────────────────────────────────────

const apiClient = axios.create({
  // VITE_API_URL=http://localhost:8000 → local direct (port exposed)
  // VITE_API_URL=''                   → relative URLs, Nginx proxies /api/* to backend (production)
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 60_000,
  headers: { Accept: 'application/json' },
});

// ── Request interceptor – attach JWT ──────────────────────────────────────────

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('foodsaver_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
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

// ── Auth API ──────────────────────────────────────────────────────────────────

export const authApi = {
  /**
   * Exchange a Google ID token for our own JWT session.
   * Called right after the Google Sign-In popup returns a credential.
   */
  googleLogin: async (credential: string): Promise<AuthSession> => {
    const { data } = await apiClient.post<AuthSession>('/api/auth/google', {
      credential,
    });
    return data;
  },
};

// ── Products API ──────────────────────────────────────────────────────────────

export const productsApi = {
  /** Fetch all items for the authenticated user, sorted by expiry date. */
  list: async (): Promise<Product[]> => {
    const { data } = await apiClient.get<Product[]>('/api/items');
    return data;
  },

  delete: async (productId: number): Promise<void> => {
    await apiClient.delete(`/api/items/${productId}`);
  },
};

// ── Items API ─────────────────────────────────────────────────────────────────

export const itemsApi = {
  list: async (userId: string): Promise<Product[]> => {
    const { data } = await apiClient.get<Product[]>('/api/items', { params: { user_id: userId } });
    return data;
  },

  create: async (payload: ItemCreateManual): Promise<Product> => {
    const { data } = await apiClient.post<Product>('/api/items', payload);
    return data;
  },

  update: async (itemId: number, payload: Partial<ItemCreateManual>): Promise<Product> => {
    const { data } = await apiClient.put<Product>(`/api/items/${itemId}`, payload);
    return data;
  },

  delete: async (itemId: number): Promise<void> => {
    await apiClient.delete(`/api/items/${itemId}`);
  },

  consume: async (itemId: number): Promise<void> => {
    await apiClient.post(`/api/items/${itemId}/consume`);
  },

  waste: async (itemId: number): Promise<void> => {
    await apiClient.post(`/api/items/${itemId}/waste`);
  },

  consumePartial: async (itemId: number, amountConsumed: number): Promise<ConsumePartialResponse> => {
    const { data } = await apiClient.post<ConsumePartialResponse>(
      `/api/items/${itemId}/consume-partial`,
      { amount_consumed: amountConsumed },
    );
    return data;
  },

  savingsSummary: async (): Promise<SavingsSummary> => {
    const { data } = await apiClient.get<SavingsSummary>('/api/items/savings-summary');
    return data;
  },
};

// ── Images API ────────────────────────────────────────────────────────────────

export const imagesApi = {
  /**
   * Upload an image and run LLM analysis.
   * The Bearer token is added automatically by the request interceptor.
   */
  analyze: async (file: File): Promise<ImageAnalysisResponse> => {
    const form = new FormData();
    form.append('file', file);

    const { data } = await apiClient.post<ImageAnalysisResponse>(
      '/api/images/analyze',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data;
  },
};

// ── Leaderboard API ───────────────────────────────────────────────────────────

export const leaderboardApi = {
  /** Fetch the ranked leaderboard of all users (requires auth). */
  list: async (): Promise<LeaderboardEntry[]> => {
    const { data } = await apiClient.get<LeaderboardEntry[]>('/api/leaderboard');
    return data;
  },
};

export default apiClient;
