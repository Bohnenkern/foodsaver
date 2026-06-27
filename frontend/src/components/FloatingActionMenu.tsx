import React, { useState } from 'react';
import '../styles/FloatingActionMenu.css';

interface FloatingActionMenuProps {
  onUploadPhoto: () => void;
  onTakePhoto: () => void;
  onAddManual: () => void;
}

const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({ onUploadPhoto, onTakePhoto, onAddManual }) => {
  const [isOpen, setIsOpen] = useState(false);
  const handleToggle = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className={`fab-container ${isOpen ? 'fab-container--open' : ''}`}>
      
      <div className="fab-menu">
        <button className="fab-item" onClick={() => { onUploadPhoto(); setIsOpen(false); }}>
          <span className="fab-item__label">Foto hochladen</span>
          <div className="fab-item__icon">📂</div>
        </button>
        <button className="fab-item" onClick={() => { onTakePhoto(); setIsOpen(false); }}>
          <span className="fab-item__label">Foto aufnehmen</span>
          <div className="fab-item__icon">📷</div>
        </button>
        <button className="fab-item" onClick={() => { onAddManual(); setIsOpen(false); }}>
          <span className="fab-item__label">Manuell hinzufügen</span>
          <div className="fab-item__icon">✏️</div>
        </button>
      </div>

      <button
        className="fab-main"
        onClick={handleToggle}
        aria-label="Add product"
        aria-expanded={isOpen}
      >
        <span className="fab-main__icon">+</span>
      </button>
    </div>
  );
};

export default FloatingActionMenu;
