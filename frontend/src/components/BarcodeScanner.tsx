/**
 * BarcodeScanner – opens the device camera and continuously scans for
 * EAN-13 / UPC-A / Code-128 barcodes using @zxing/browser.
 *
 * Props:
 *   onDetect(code) – called once when a barcode is successfully read.
 *   onCancel()     – called when the user dismisses the scanner.
 */
import React, { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { NotFoundException } from '@zxing/library';
import '../styles/BarcodeScanner.css';

interface BarcodeScannerProps {
  onDetect: (code: string) => void;
  onCancel: () => void;
}

const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onDetect, onCancel }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const detectedRef = useRef(false); // guard: fire onDetect only once
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState('Kamera wird gestartet…');

  useEffect(() => {
    let controls: { stop: () => void } | null = null;

    const startScanner = async () => {
      if (!videoRef.current) return;

      try {
        readerRef.current = new BrowserMultiFormatReader();
        setHint('Barcode in den Rahmen halten');

        controls = await readerRef.current.decodeFromVideoDevice(
          undefined, // use default camera
          videoRef.current,
          (result, err) => {
            if (result && !detectedRef.current) {
              detectedRef.current = true;
              setHint(`✅ Erkannt: ${result.getText()}`);
              controls?.stop();
              onDetect(result.getText());
            }
            if (err && !(err instanceof NotFoundException)) {
              // NotFoundException fires every frame when nothing is found – ignore it
              console.warn('ZXing scan error:', err);
            }
          }
        );
      } catch (e) {
        console.error('Camera init error:', e);
        setError(
          'Kamera konnte nicht gestartet werden. Bitte Kameraberechtigungen prüfen.'
        );
      }
    };

    startScanner();

    return () => {
      controls?.stop();
    };
  }, [onDetect]);

  return (
    <div className="barcode-scanner">
      <div className="barcode-scanner__header">
        <h2 className="barcode-scanner__title">Barcode scannen</h2>
        <button className="barcode-scanner__close" onClick={onCancel} aria-label="Schließen">
          ✕
        </button>
      </div>

      <div className="barcode-scanner__viewport">
        {error ? (
          <div className="barcode-scanner__error">{error}</div>
        ) : (
          <>
            <video
              ref={videoRef}
              className="barcode-scanner__video"
              autoPlay
              playsInline
              muted
            />
            {/* Scan frame overlay */}
            <div className="barcode-scanner__frame">
              <div className="barcode-scanner__frame-corner barcode-scanner__frame-corner--tl" />
              <div className="barcode-scanner__frame-corner barcode-scanner__frame-corner--tr" />
              <div className="barcode-scanner__frame-corner barcode-scanner__frame-corner--bl" />
              <div className="barcode-scanner__frame-corner barcode-scanner__frame-corner--br" />
              <div className="barcode-scanner__scan-line" />
            </div>
          </>
        )}
      </div>

      <p className="barcode-scanner__hint">{hint}</p>

      <button className="barcode-scanner__cancel-btn" onClick={onCancel}>
        Abbrechen
      </button>
    </div>
  );
};

export default BarcodeScanner;
