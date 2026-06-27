/**
 * voiceApi.ts – API client for Speech-to-Text (Deepgram) and
 * Text-to-Speech (Cartesia) backend endpoints.
 */
import apiClient from './client';

/**
 * Upload an audio blob and receive a transcript string.
 * Backend proxies to Deepgram nova-2.
 */
export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  const form = new FormData();
  form.append('file', audioBlob, 'recording.webm');

  const { data } = await apiClient.post<{ transcript: string }>(
    '/api/voice/transcribe',
    form,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data.transcript;
}

/**
 * Send text to the backend and receive raw MP3 audio bytes.
 * Backend proxies to Cartesia sonic-2.
 * Returns an object URL that can be set as audio.src.
 */
export async function synthesizeSpeech(text: string): Promise<string> {
  const response = await apiClient.post('/api/voice/speak', { text }, { responseType: 'blob' });
  const blob = new Blob([response.data], { type: 'audio/mpeg' });
  return URL.createObjectURL(blob);
}
