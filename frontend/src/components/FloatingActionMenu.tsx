import React, { useState } from 'react';
import '../styles/FloatingActionMenu.css';

interface FloatingActionMenuProps {
  onUploadPhoto: () => void;
  onTakePhoto: () => void;
  onScanBarcode: () => void;
  onAddManual: () => void;
}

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
        <button
          className="fab-item"
          onClick={() => { onUploadPhoto(); close(); }}
          title="Upload Photo"
        >
          <span className="fab-item__label">Upload photo</span>
          <div className="fab-item__icon">📂</div>
        </button>
        <button
          className="fab-item"
          onClick={() => { onTakePhoto(); close(); }}
          title="Take a Photo"
        >
          <span className="fab-item__label">Take a photo</span>
          <div className="fab-item__icon">📷</div>
        </button>
        <button
          className="fab-item"
          onClick={() => { onScanBarcode(); close(); }}
          title="Scan Barcode"
        >
          <span className="fab-item__label">Scan barcode</span>
          <div className="fab-item__icon">&#x258C;&#x2590;</div>
        </button>
        <button
          className="fab-item"
          onClick={() => { onAddManual(); close(); }}
          title="Add manually"
        >
          <span className="fab-item__label">Manuell hinzufügen</span>
          <div className="fab-item__icon">✏️</div>
        </button>
      </div>
      <button
        className="fab-main"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Add product"
        aria-expanded={isOpen}
      >
        <span className="fab-main__icon">+</span>
      </button>
    </div>
  );
};

export default FloatingActionMenu;