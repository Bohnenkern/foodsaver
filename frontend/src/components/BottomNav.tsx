import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import '../styles/BottomNav.css';

/* ── Inline SVG Icons (no external dependency) ──────────────────────────── */
const IconChart = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="12" width="4" height="9" rx="1" />
    <rect x="10" y="7" width="4" height="14" rx="1" />
    <rect x="17" y="3" width="4" height="18" rx="1" />
  </svg>
);

const IconList = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <circle cx="3.5" cy="6" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="3.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="3.5" cy="18" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

const ITEMS = [
  { label: 'Upload',  symbol: '↑', action: 'upload',  dx: -62, dy: 62 },
  { label: 'Foto',    symbol: '◎', action: 'camera',  dx: -23, dy: 85 },
  { label: 'Barcode', symbol: '▌▐', action: 'barcode', dx:  23, dy: 85 },
  { label: 'Manuell', symbol: '+', action: 'manual',  dx:  62, dy: 62 },
] as const;

const BottomNav: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { openUploadPhoto, openTakePhoto, openScanBarcode, openAddManual } = useAppContext();

  const handleAction = (action: string) => {
    setIsOpen(false);
    if (action === 'upload')  openUploadPhoto();
    if (action === 'camera')  openTakePhoto();
    if (action === 'barcode') openScanBarcode();
    if (action === 'manual')  openAddManual();
  };

  return (
    <>
      {isOpen && <div className="bottom-nav__backdrop" onClick={() => setIsOpen(false)} />}

      <nav className="bottom-nav" role="navigation" aria-label="Hauptnavigation">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `bottom-nav__tab${isActive ? ' bottom-nav__tab--active' : ''}`}
        >
          <IconChart />
          <span className="bottom-nav__tab-label">Dashboard</span>
        </NavLink>

        <div className="bottom-nav__center">
          {ITEMS.map((item) => (
            <button
              key={item.action}
              className={`bottom-nav__fan-item${isOpen ? ' bottom-nav__fan-item--open' : ''}`}
              style={isOpen
                ? { transform: `translate(calc(-50% + ${item.dx}px), calc(50% - ${item.dy}px))` }
                : { transform: 'translate(-50%, 50%) scale(0)' }
              }
              onClick={() => handleAction(item.action)}
              aria-label={item.label}
              tabIndex={isOpen ? 0 : -1}
            >
              <span className="bottom-nav__fan-symbol">{item.symbol}</span>
              <span className="bottom-nav__fan-label">{item.label}</span>
            </button>
          ))}

          <button
            className={`bottom-nav__fab${isOpen ? ' bottom-nav__fab--open' : ''}`}
            onClick={() => setIsOpen((v) => !v)}
            aria-label="Produkt hinzufügen"
            aria-expanded={isOpen}
          >
            <span className="bottom-nav__fab-icon">{isOpen ? '×' : '+'}</span>
          </button>
        </div>

        <NavLink
          to="/groceries"
          className={({ isActive }) => `bottom-nav__tab${isActive ? ' bottom-nav__tab--active' : ''}`}
        >
          <IconList />
          <span className="bottom-nav__tab-label">Lebensmittel</span>
        </NavLink>
      </nav>
    </>
  );
};

export default BottomNav;
