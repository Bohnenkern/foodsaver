import React, { useState, useRef, useEffect, useCallback } from "react";
import { sendAgentCommand } from "../api/agentApi";
import VoiceOverlay from "./VoiceOverlay";
import "../styles/ChatModal.css";

interface Message {
  id: number;
  role: "user" | "agent";
  text: string;
}

interface ChatModalProps {
  onClose: () => void;
  onAgentActionCompleted: () => void;
}

const ChatModal: React.FC<ChatModalProps> = ({
  onClose,
  onAgentActionCompleted,
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: "agent",
      text: "Magst du etwas über deinen Vorrat wissen? Ein Lebensmittel hinzufügen oder entfernen? Etwas kochen? Brokkoli?",
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Voice overlay state
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  // Text of the latest agent message waiting to be spoken by TTS
  const [pendingSpeak, setPendingSpeak] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nextId = useRef(1);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input on open (unless voice is open)
  useEffect(() => {
    if (!isVoiceOpen) inputRef.current?.focus();
  }, [isVoiceOpen]);

  // ── Core send-message logic (shared by text input and voice) ──────────────
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return;

      const userMsg: Message = { id: nextId.current++, role: "user", text };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);

      try {
        const response = await sendAgentCommand(text);
        const agentMsg: Message = {
          id: nextId.current++,
          role: "agent",
          text: response,
        };
        setMessages((prev) => [...prev, agentMsg]);

        // If voice overlay is open → queue the response for TTS
        if (isVoiceOpen) {
          setPendingSpeak(response);
        }

        onAgentActionCompleted();
      } catch (err) {
        const errText =
          err instanceof Error ? err.message : "Ein Fehler ist aufgetreten.";
        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: "agent",
            text: `❌ Fehler: ${errText}`,
          },
        ]);
      } finally {
        setIsLoading(false);
        if (!isVoiceOpen) inputRef.current?.focus();
      }
    },
    [isLoading, isVoiceOpen, onAgentActionCompleted],
  );

  const handleSend = () => {
    const text = inputValue.trim();
    if (text) {
      setInputValue("");
      sendMessage(text);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div
      className="chat-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="FoodSaver Chat"
    >
      <div className="chat-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="chat-modal__header">
          <div className="chat-modal__header-title">
            <span className="chat-modal__header-icon">🥦</span>
            <div>
              <h2 className="chat-modal__title">Brocc</h2>
              <p className="chat-modal__subtitle">
                The broccoli with a back end.
              </p>
            </div>
          </div>
          <button
            className="chat-modal__close"
            onClick={onClose}
            aria-label="Chat schließen"
          >
            ✕
          </button>
        </div>

        {/* Messages */}
        <div className="chat-modal__messages">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-modal__message chat-modal__message--${msg.role}`}
            >
              {msg.role === "agent" && (
                <div className="chat-modal__avatar">🥦</div>
              )}
              <div className="chat-modal__bubble">{msg.text}</div>
            </div>
          ))}
          {isLoading && (
            <div className="chat-modal__message chat-modal__message--agent">
              <div className="chat-modal__avatar">🥦</div>
              <div className="chat-modal__bubble chat-modal__bubble--loading">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input row */}
        <div className="chat-modal__input-row">
          <textarea
            ref={inputRef}
            className="chat-modal__input"
            placeholder='z.B. "Ich habe Milch und Eier gekauft"'
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={isLoading}
          />

          {/* Mic button – opens VoiceOverlay */}
          <button
            className="chat-modal__mic"
            onClick={() => setIsVoiceOpen(true)}
            aria-label="Sprachassistent öffnen"
            title="Sprachassistent"
            type="button"
          >
            🎤
          </button>

          <button
            className="chat-modal__send"
            onClick={handleSend}
            disabled={!inputValue.trim() || isLoading}
            aria-label="Nachricht senden"
          >
            ➤
          </button>
        </div>
        <p className="chat-modal__hint">
          Enter zum Senden · Shift+Enter für Zeilenumbruch
        </p>

        {/* Voice overlay – renders over the chat body */}
        {isVoiceOpen && (
          <VoiceOverlay
            onClose={() => setIsVoiceOpen(false)}
            onSendMessage={(transcript) => {
              // Route transcript through the same send pipeline
              sendMessage(transcript);
            }}
            pendingSpeak={pendingSpeak}
            onSpeakDone={() => setPendingSpeak(null)}
          />
        )}
      </div>
    </div>
  );
};

export default ChatModal;
