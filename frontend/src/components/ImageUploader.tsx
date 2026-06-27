/**
 * ImageUploader – drag-and-drop + click-to-upload component.
 * Shows a preview of the selected image before uploading.
 * Calls the image analysis API and passes results up via onAnalysisComplete.
 */
import React, { useCallback, useRef, useState } from 'react';
import { imagesApi } from '../api/client';
import type { Product } from '../types';
import '../styles/ImageUploader.css';

interface ImageUploaderProps {
  userId: string;
  onAnalysisComplete: (products: Product[]) => void;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const ImageUploader: React.FC<ImageUploaderProps> = ({ userId, onAnalysisComplete }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrorMsg('Please upload a JPEG, PNG or WebP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('File is too large. Maximum size is 10 MB.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreview(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }, []);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleAnalyse = async () => {
    if (!selectedFile) return;
    setIsAnalysing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const result = await imagesApi.analyze(userId, selectedFile);
      setSuccessMsg(`✓ ${result.message}`);
      onAnalysisComplete(result.products);
      // Reset after success
      setSelectedFile(null);
      setPreview(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed. Please try again.');
    } finally {
      setIsAnalysing(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreview(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="image-uploader">
      <h2 className="image-uploader__title">📸 Scan Your Groceries</h2>
      <p className="image-uploader__subtitle">
        Take a photo of your groceries and let AI estimate the expiry dates.
      </p>

      {/* Drop zone */}
      {!preview && (
        <div
          id="drop-zone"
          className={`image-uploader__dropzone ${isDragging ? 'image-uploader__dropzone--active' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          role="button"
          aria-label="Upload food image"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
        >
          <div className="image-uploader__dropzone-icon">📂</div>
          <p className="image-uploader__dropzone-text">
            Drag & drop an image here, or <strong>click to browse</strong>
          </p>
          <p className="image-uploader__dropzone-hint">JPEG, PNG or WebP · max 10 MB</p>
          <input
            ref={fileInputRef}
            id="file-input"
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </div>
      )}

      {/* Preview */}
      {preview && (
        <div className="image-uploader__preview">
          <img
            className="image-uploader__preview-img"
            src={preview}
            alt="Selected food image"
          />
          <div className="image-uploader__preview-actions">
            <button
              id="analyse-btn"
              className="image-uploader__btn image-uploader__btn--primary"
              onClick={handleAnalyse}
              disabled={isAnalysing}
            >
              {isAnalysing ? (
                <>
                  <span className="image-uploader__spinner" /> Analysing…
                </>
              ) : (
                '🔍 Analyse'
              )}
            </button>
            <button
              id="reset-btn"
              className="image-uploader__btn image-uploader__btn--secondary"
              onClick={handleReset}
              disabled={isAnalysing}
            >
              ✕ Change Image
            </button>
          </div>
        </div>
      )}

      {errorMsg && <p className="image-uploader__error" role="alert">{errorMsg}</p>}
      {successMsg && <p className="image-uploader__success" role="status">{successMsg}</p>}
    </div>
  );
};

export default ImageUploader;
