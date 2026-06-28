/**
 * VoiceOverlay – the full-screen broccoli voice interface.
 *
 * Props:
 *   onClose()                    – dismiss the overlay
 *   onSendMessage(text: string)  – called with the transcribed text so
 *                                  ChatModal can forward it to the agent
 *   pendingSpeak: string | null  – when ChatModal receives an agent reply it
 *                                  passes the text here; the overlay reads it
 *                                  aloud and vibrates the broccoli
 *   onSpeakDone()                – called after TTS playback finishes so
 *                                  ChatModal can clear pendingSpeak
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { transcribeAudio, synthesizeSpeech } from '../api/voiceApi';
import '../styles/VoiceOverlay.css';

type OverlayState = 'idle' | 'recording' | 'transcribing' | 'speaking';

interface VoiceOverlayProps {
  onClose: () => void;
  onSendMessage: (text: string) => void;
  pendingSpeak: string | null;
  onSpeakDone: () => void;
}

const VoiceOverlay: React.FC<VoiceOverlayProps> = ({
  onClose,
  onSendMessage,
  pendingSpeak,
  onSpeakDone,
}) => {
  const [state, setState] = useState<OverlayState>('idle');
  const [statusText, setStatusText] = useState('Drücke das Mikrofon um zu sprechen');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  // ── Speak pending agent reply ──────────────────────────────────────────────
  useEffect(() => {
    if (!pendingSpeak || state === 'recording') return;

    let cancelled = false;

    const speak = async () => {
      setState('speaking');
      setStatusText('Der Assistent spricht…');
      try {
        const url = await synthesizeSpeech(pendingSpeak);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrlRef.current = url;

        const audio = new Audio(url);
        audioRef.current = audio;

        audio.onended = () => {
          URL.revokeObjectURL(url);
          objectUrlRef.current = null;
          if (!cancelled) {
            setState('idle');
            setStatusText('Drücke das Mikrofon um zu sprechen');
            onSpeakDone();
          }
        };

        audio.onerror = () => {
          URL.revokeObjectURL(url);
          if (!cancelled) {
            setState('idle');
            setStatusText('Drücke das Mikrofon um zu sprechen');
            onSpeakDone();
          }
        };

        await audio.play();
      } catch (err) {
        console.error('TTS error:', err);
        if (!cancelled) {
          setState('idle');
          setStatusText('Sprachausgabe fehlgeschlagen.');
          onSpeakDone();
        }
      }
    };

    speak();

    return () => {
      cancelled = true;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [pendingSpeak]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Recording ─────────────────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm',
      });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        // Stop all tracks so the mic indicator disappears
        stream.getTracks().forEach((t) => t.stop());

        setState('transcribing');
        setStatusText('Transkribiere…');

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        try {
          const transcript = await transcribeAudio(blob);
          if (transcript) {
            setStatusText(`"${transcript}"`);
            onSendMessage(transcript);
          } else {
            setStatusText('Nichts verstanden. Bitte nochmal versuchen.');
          }
        } catch {
          setStatusText('Transkription fehlgeschlagen.');
        } finally {
          setState('idle');
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setState('recording');
      setStatusText('Höre zu… Drücke nochmal um zu stoppen');
    } catch {
      setStatusText('Kein Mikrofonzugriff. Bitte Berechtigungen prüfen.');
    }
  }, [onSendMessage]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
  }, []);

  const handleMicClick = () => {
    if (state === 'recording') {
      stopRecording();
    } else if (state === 'idle') {
      startRecording();
    }
  };

  // Stop speaking when overlay is closed
  const handleClose = () => {
    audioRef.current?.pause();
    mediaRecorderRef.current?.stop();
    onClose();
  };

  // ── Derived UI state ───────────────────────────────────────────────────────
  const isSpeaking = state === 'speaking';
  const isRecording = state === 'recording';
  const isProcessing = state === 'transcribing';
  const micDisabled = isProcessing || isSpeaking;

  return (
    <div className="voice-overlay" role="dialog" aria-label="Sprachassistent">
      <button className="voice-overlay__close" onClick={handleClose} aria-label="Schließen">
        ✕
      </button>

      {/* Broccoli – vibrates while speaking */}
      <div
        className={[
          'voice-overlay__broccoli',
          isSpeaking && 'voice-overlay__broccoli--speaking',
          isRecording && 'voice-overlay__broccoli--listening',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-hidden="true"
      >
        🥦
      </div>

      {/* Status text */}
      <p className="voice-overlay__status">{statusText}</p>

      {/* Sound-wave bars when speaking */}
      {isSpeaking && (
        <div className="voice-overlay__wave" aria-hidden="true">
          {[...Array(5)].map((_, i) => (
            <span key={i} className="voice-overlay__bar" style={{ animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      )}

      {/* Mic button */}
      <button
        className={[
          'voice-overlay__mic',
          isRecording && 'voice-overlay__mic--active',
          micDisabled && 'voice-overlay__mic--disabled',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={handleMicClick}
        disabled={micDisabled}
        aria-label={isRecording ? 'Aufnahme stoppen' : 'Sprechen starten'}
      >
        {isRecording ? '⏹' : isProcessing ? '⏳' : '🎤'}
      </button>

      <p className="voice-overlay__hint">
        {isRecording
          ? 'Nochmal drücken zum Stoppen'
          : isSpeaking
          ? 'Assistent spricht…'
          : 'Mikrofon drücken zum Sprechen'}
      </p>
    </div>
  );
};

export default VoiceOverlay;
