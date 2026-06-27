/**
 * NotFoundPage – 404 fallback route.
 */
import React from 'react';
import '../styles/NotFoundPage.css';

const NotFoundPage: React.FC = () => (
  <div className="not-found">
    <div className="not-found__icon">🔍</div>
    <h1 className="not-found__title">404</h1>
    <p className="not-found__subtitle">Page not found</p>
    <a href="/" className="not-found__link">← Back to Home</a>
  </div>
);

export default NotFoundPage;
