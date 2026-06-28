import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import '../styles/BottomNav.css';

const ITEMS = [
  { label: 'Upload',  icon: '📂', action: 'upload',  dx: -62, dy: 62 },
  { label: 'Foto',    icon: '📷', action: 'camera',  dx: -23, dy: 85 },
  { label: 'Barcode', icon: '▌▐', action: 'barcode', dx:  23, dy: 85 },
  { label: 'Manuell', icon: '✏️', action: 'manual',  dx:  62, dy: 62 },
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

      <nav className="bottom-nav">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `bottom-nav__tab${isActive ? ' bottom-nav__tab--active' : ''}`}
        >
          <span className="bottom-nav__tab-icon">📊</span>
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
              <span className="bottom-nav__fan-icon">{item.icon}</span>
              <span className="bottom-nav__fan-label">{item.label}</span>
            </button>
          ))}

          <button
            className={`bottom-nav__fab${isOpen ? ' bottom-nav__fab--open' : ''}`}
            onClick={() => setIsOpen((v) => !v)}
            aria-label="Menü öffnen"
            aria-expanded={isOpen}
          >
            +
          </button>
        </div>

        <NavLink
          to="/groceries"
          className={({ isActive }) => `bottom-nav__tab${isActive ? ' bottom-nav__tab--active' : ''}`}
        >
          <span className="bottom-nav__tab-icon">🥦</span>
          <span className="bottom-nav__tab-label">Lebensmittel</span>
        </NavLink>
      </nav>
    </>
  );
};

export default BottomNav;
