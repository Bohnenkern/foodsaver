import React, { useState, useRef, useEffect } from "react";
import { sendAgentCommand } from "../api/agentApi";
import "../styles/ChatModal.css";

interface Message {
  id: number;
  role: "user" | "agent";
  text: string;
}

interface ChatModalProps {
  onClose: () => void;
  onAgentActionCompleted: () => void; // called after agent modifies inventory → triggers list reload
}

const ChatModal: React.FC<ChatModalProps> = ({
  onClose,
  onAgentActionCompleted,
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: "agent",
      text: 'Servus! 👋 Ich bin dein FoodSaver-Assistent. Sag mir z.B. "Ich habe 500g Joghurt und 1L Milch gekauft" oder "Markiere den Käse als geöffnet".',
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<unknown[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  let nextId = useRef(1);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input on open
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSend = async () => {
    const text = inputValue.trim();
    if (!text || isLoading) return;

    const userMsg: Message = { id: nextId.current++, role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsLoading(true);

    try {
      // Send command to the pydantic-ai agent via POST /api/agent/command
      const { response, conversationHistory: newHistory } =
        await sendAgentCommand(text, conversationHistory);
      setConversationHistory(newHistory);

      setMessages((prev) => [
        ...prev,
        { id: nextId.current++, role: "agent", text: response },
      ]);

      // Reload the product list since the agent may have modified the inventory
      onAgentActionCompleted();
    } catch (err) {
      const errText =
        err instanceof Error ? err.message : "Ein Fehler ist aufgetreten.";
      setMessages((prev) => [
        ...prev,
        { id: nextId.current++, role: "agent", text: `❌ Fehler: ${errText}` },
      ]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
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
              <h2 className="chat-modal__title">FoodSaver Assistent</h2>
              <p className="chat-modal__subtitle">
                Sag mir was du gekauft hast oder verwalte deinen Vorrat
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
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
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
      </div>
    </div>
  );
};

export default ChatModal;
