/**
 * Layout – persistent shell with header (logo + UserSelector) and main content area.
 */
import React from 'react';
import UserSelector from './UserSelector';
import '../styles/Layout.css';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <div className="layout">
      <header className="layout__header">
        <div className="layout__logo">
          <span className="layout__logo-icon">🥦</span>
          <span className="layout__logo-text">FoodSaver</span>
        </div>
        <UserSelector />
      </header>
      <main className="layout__main">{children}</main>
      <footer className="layout__footer">
        <span>FoodSaver &copy; {new Date().getFullYear()} – Reduce food waste with AI</span>
      </footer>
    </div>
  );
};

export default Layout;
