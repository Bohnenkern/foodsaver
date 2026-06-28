// TypeScript types shared across the application

export interface User {
  id: number;
  user_id: string;       // = google_sub
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  last_login_at: string;
}

export interface AuthSession {
  access_token: string;
  token_type: string;
  expires_in: number;    // seconds
  user: User;
}

export interface Product {
  id: number;
  user_id: string;
  name: string;
  category: string | null;
  expected_expiration_date: string | null; // ISO date string "YYYY-MM-DD"
  amount: number;
  unit: 'ml' | 'g' | 'pcs';
  status: 'new' | 'opened' | 'cooked' | 'wasted';
  estimated_calories: number;
  price: number | null;
  confidence_score: number | null;
  image_path: string | null;
  created_at: string;
}

export interface ImageAnalysisResponse {
  items: Product[]; // backend returns 'items' key
  message: string;
}

export interface ApiError {
  detail: string;
}

export type ExpiryStatus = 'critical' | 'warning' | 'ok' | 'unknown';

export interface SavingsSummary {
  total_saved_eur: number;
  total_wasted_eur: number;
  items_rescued: number;
  items_wasted: number;
  streak_days: number;
}

export interface ItemCreateManual {
  name: string;
  category: string | null;
  expected_expiration_date: string | null;
  amount: number;
  unit: 'ml' | 'g' | 'pcs';
  estimated_calories: number;
  price: number | null;
}

export interface ConsumePartialResponse {
  finalized: boolean;
  item: Product | null;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  total_saved_eur: number;
  items_rescued: number;
}

