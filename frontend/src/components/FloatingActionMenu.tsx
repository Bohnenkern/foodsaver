import React, { useState } from 'react';
import '../styles/FloatingActionMenu.css';

interface FloatingActionMenuProps {
  onUploadPhoto: () => void;
  onTakePhoto: () => void;
}

const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({ onUploadPhoto, onTakePhoto }) => {
  const [isOpen, setIsOpen] = useState(false);
  const handleToggle = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className={`fab-container ${isOpen ? 'fab-container--open' : ''}`}>
      
      <div className="fab-menu">
        <button
          className="fab-item"
          onClick={() => {
            onUploadPhoto();
            setIsOpen(false);
          }}
          title="Upload Photo"
        >
          <span className="fab-item__label">Upload photo</span>
          <div className="fab-item__icon">📂</div>
        </button>
        
        <button
          className="fab-item"
          onClick={() => {
            onTakePhoto();
            setIsOpen(false);
          }}
          title="Take a Photo"
        >
          <span className="fab-item__label">Take a photo</span>
          <div className="fab-item__icon">📷</div>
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
