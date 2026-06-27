import React, { useRef, useState, useCallback, useEffect } from 'react';
import '../styles/CameraView.css';

interface CameraViewProps {
  onCapture: (file: File) => void;
  onCancel: () => void;
}

const CameraView: React.FC<CameraViewProps> = ({ onCapture, onCancel }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const startCamera = useCallback(async (mode: 'environment' | 'user') => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode }
      });
      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg('Could not access camera. Please allow camera permissions.');
      console.error(err);
    }
  }, [stream]);

  // Start camera on mount
  useEffect(() => {
    startCamera(facingMode);
    
    return () => {
      // Cleanup on unmount
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount, we'll manually call startCamera on flip

  const handleFlip = () => {
    const newMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(newMode);
    startCamera(newMode);
  };

  const handleCapture = () => {
    if (!videoRef.current) return;
    
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
          onCapture(file);
        }
      }, 'image/jpeg', 0.9);
    }
  };

  return (
    <div className="camera-view">
      <div className="camera-view__header">
        <h3 className="camera-view__title">Take a Photo</h3>
      </div>
      
      {errorMsg ? (
        <div className="camera-view__error">{errorMsg}</div>
      ) : (
        <div className="camera-view__video-container">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="camera-view__video"
          />
        </div>
      )}

      <div className="camera-view__controls">
        <button className="camera-view__btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button 
          className="camera-view__btn-capture" 
          onClick={handleCapture}
          disabled={!!errorMsg}
          aria-label="Take photo"
        >
          <div className="camera-view__btn-capture-inner"></div>
        </button>
        <button className="camera-view__btn-secondary" onClick={handleFlip}>
          Flip
        </button>
      </div>
    </div>
  );
};

export default CameraView;
