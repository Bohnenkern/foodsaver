import React from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import App from './App';
import './index.css';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;

if (!googleClientId) {
  console.warn(
    '[FoodSaver] VITE_GOOGLE_CLIENT_ID is not set. ' +
    'Google Sign-In will not work. ' +
    'Add it to your .env file and restart the dev server.'
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={googleClientId ?? ''}>
      <App />
    </GoogleOAuthProvider>
  </React.StrictMode>
);
