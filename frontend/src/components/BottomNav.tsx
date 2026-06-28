import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import '../styles/BottomNav.css';

/* ── Nav Icons ───────────────────────────────────────────────────────────── */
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

/* ── Fan Action Icons ────────────────────────────────────────────────────── */
const IconUpload = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const IconCamera = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);

const IconBarcode = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true">
    <rect x="1"  y="3" width="2" height="15" />
    <rect x="4"  y="3" width="1" height="15" />
    <rect x="6"  y="3" width="2" height="15" />
    <rect x="9"  y="3" width="1" height="15" />
    <rect x="11" y="3" width="3" height="15" />
    <rect x="15" y="3" width="1" height="15" />
    <rect x="17" y="3" width="2" height="15" />
    <rect x="20" y="3" width="1" height="15" />
    <rect x="22" y="3" width="1" height="15" />
    <rect x="1"  y="19" width="6" height="1.5" />
    <rect x="9"  y="19" width="6" height="1.5" />
    <rect x="17" y="19" width="6" height="1.5" />
  </svg>
);

const IconPencil = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

/* ── Fan items config ────────────────────────────────────────────────────── */
const ITEMS: { label: string; icon: React.ReactNode; action: string; dx: number; dy: number }[] = [
  { label: 'Upload',  icon: <IconUpload />,  action: 'upload',  dx: -62, dy: 62 },
  { label: 'Foto',    icon: <IconCamera />,  action: 'camera',  dx: -23, dy: 85 },
  { label: 'Barcode', icon: <IconBarcode />, action: 'barcode', dx:  23, dy: 85 },
  { label: 'Manuell', icon: <IconPencil />,  action: 'manual',  dx:  62, dy: 62 },
];

/* ── Component ───────────────────────────────────────────────────────────── */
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
              <span className="bottom-nav__fan-symbol">{item.icon}</span>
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
