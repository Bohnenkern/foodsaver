import apiClient from './client';
import type { ImageAnalysisResponse } from '../types';

/**
 * Submit a scanned barcode to the backend.
 * The backend queries Open Food Facts and fills missing fields via LLM.
 * Returns the same ImageAnalysisResponse as image analysis, so the
 * frontend can reuse the exact same onAnalysisComplete handler.
 */
export async function scanBarcode(barcode: string): Promise<ImageAnalysisResponse> {
  const { data } = await apiClient.post<ImageAnalysisResponse>('/api/barcode/scan', {
    barcode,
  });
  return data;
}
