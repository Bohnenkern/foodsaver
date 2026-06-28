/**
 * Layout – persistent shell with header and main content area.
 */
import React from 'react';
import UserSelector from './UserSelector';
import '../styles/Layout.css';

interface LayoutProps {
  children: React.ReactNode;
  streakDays?: number;
}

const Layout: React.FC<LayoutProps> = ({ children, streakDays }) => {
  return (
    <div className="layout">
      <header className="layout__header">
        <div className="layout__brand-group">
          <div className="layout__brand">
            Food<span>Saver</span>
          </div>
          {streakDays !== undefined && (
            <span className="layout__streak-chip">🔥 {streakDays}</span>
          )}
        </div>
        <UserSelector />
      </header>
      <main className="layout__main">
        <div className="layout__content">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
