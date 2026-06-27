// TypeScript types shared across the application

export interface User {
  id: number;
  user_id: string;
  display_name: string | null;
  created_at: string;
}

export interface Product {
  id: number;
  user_id: string;
  name: string;
  category: string | null;
  estimated_expiry_date: string | null; // ISO date string "YYYY-MM-DD"
  confidence_score: number | null;
  image_path: string | null;
  created_at: string;
}

export interface ImageAnalysisResponse {
  products: Product[];
  message: string;
}

export interface ApiError {
  detail: string;
}

export type ExpiryStatus = 'critical' | 'warning' | 'ok' | 'unknown';
