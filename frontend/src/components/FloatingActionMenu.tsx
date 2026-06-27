import React, { useState, useRef } from 'react';
import '../styles/FloatingActionMenu.css';

interface FloatingActionMenuProps {
  onUploadPhoto: () => void;
  onTakePhoto: (file: File) => void;
}

const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({ onUploadPhoto, onTakePhoto }) => {
  const [isOpen, setIsOpen] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleToggle = () => {
    setIsOpen(!isOpen);
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onTakePhoto(file);
      setIsOpen(false);
    }
    // Reset input so the same file can be selected again if needed
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
    }
  };

  return (
    <div className={`fab-container ${isOpen ? 'fab-container--open' : ''}`}>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={cameraInputRef}
        onChange={handleCameraChange}
        style={{ display: 'none' }}
      />
      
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
          onClick={() => cameraInputRef.current?.click()}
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
