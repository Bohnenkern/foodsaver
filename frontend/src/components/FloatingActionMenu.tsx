import React, { useState } from 'react';
import '../styles/FloatingActionMenu.css';

interface FloatingActionMenuProps {
  onUploadPhoto: () => void;
  onTakePhoto: () => void;
  onScanBarcode: () => void;
  onAddManual: () => void;
}

// ── SVG Icons ─────────────────────────────────────────────────────────────────

const IconUpload = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="17 8 12 3 7 8"/>
    <line x1="12" y1="3" x2="12" y2="15"/>
  </svg>
);

const IconCamera = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
    <circle cx="12" cy="13" r="4"/>
  </svg>
);

const IconBarcode = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
    <rect x="1"  y="3" width="2" height="16"/>
    <rect x="4"  y="3" width="1" height="16"/>
    <rect x="6"  y="3" width="2" height="16"/>
    <rect x="9"  y="3" width="1" height="16"/>
    <rect x="11" y="3" width="3" height="16"/>
    <rect x="15" y="3" width="1" height="16"/>
    <rect x="17" y="3" width="2" height="16"/>
    <rect x="20" y="3" width="1" height="16"/>
    <rect x="22" y="3" width="1" height="16"/>
    <rect x="1"  y="20" width="6" height="1"/>
    <rect x="9"  y="20" width="6" height="1"/>
    <rect x="17" y="20" width="6" height="1"/>
  </svg>
);

const IconPencil = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
);

// ── Component ─────────────────────────────────────────────────────────────────

const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({
  onUploadPhoto,
  onTakePhoto,
  onScanBarcode,
  onAddManual,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <div className={`fab-container ${isOpen ? 'fab-container--open' : ''}`}>
      <div className="fab-menu">
        <button className="fab-item" onClick={() => { onUploadPhoto(); close(); }} title="Foto hochladen">
          <span className="fab-item__label">Upload</span>
          <div className="fab-item__icon"><IconUpload /></div>
        </button>
        <button className="fab-item" onClick={() => { onTakePhoto(); close(); }} title="Foto aufnehmen">
          <span className="fab-item__label">Foto</span>
          <div className="fab-item__icon"><IconCamera /></div>
        </button>
        <button className="fab-item" onClick={() => { onScanBarcode(); close(); }} title="Barcode scannen">
          <span className="fab-item__label">Barcode</span>
          <div className="fab-item__icon"><IconBarcode /></div>
        </button>
        <button className="fab-item" onClick={() => { onAddManual(); close(); }} title="Manuell hinzufügen">
          <span className="fab-item__label">Manuell</span>
          <div className="fab-item__icon"><IconPencil /></div>
        </button>
      </div>
      <button
        className="fab-main"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Produkt hinzufügen"
        aria-expanded={isOpen}
      >
        <span className="fab-main__icon">+</span>
      </button>
    </div>
  );
};

export default FloatingActionMenu;
