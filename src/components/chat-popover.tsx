"use client";

import { useChat } from "@ai-sdk/react";
import { useState, useRef, useEffect } from "react";

interface ChatPopoverProps {
  onEntityAdded: () => void;
}

export function ChatPopover({ onEntityAdded }: ChatPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const addCountRef = useRef(0);

  const { messages, sendMessage } = useChat();

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-focus input when popover opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Detect successful entity additions and trigger map refresh
  useEffect(() => {
    let count = 0;
    for (const msg of messages) {
      for (const part of msg.parts) {
        if (part.type === "tool-add_entity") {
          const p = part as any;
          // Check result in any property the SDK might use
          const result = p.result ?? p.output ?? p.data;
          if (result?.success) {
            count++;
          }
        }
      }
    }
    if (count > addCountRef.current) {
      addCountRef.current = count;
      onEntityAdded();
    }
  }, [messages, onEntityAdded]);

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;
    sendMessage({ text });
    setInput("");
  };

  return (
    <>
      {/* Floating chat button */}
      <button
        onClick={() => setIsOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-50 w-12 h-12 rounded-full bg-[#252838] border border-[#3b82f6] text-[#3b82f6] flex items-center justify-center hover:bg-[#3b82f6] hover:text-white transition-colors shadow-lg"
        title="Open Ecosystem Assistant"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </button>

      {/* Chat popover */}
      {isOpen && (
        <div className="fixed bottom-20 right-5 z-50 w-[400px] h-[500px] bg-[#161822] border border-[#252838] rounded-xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#252838] shrink-0">
            <h3 className="text-sm font-semibold text-white">
              Ecosystem Assistant
            </h3>
            <button
              onClick={() => setIsOpen(false)}
              className="text-[#666] hover:text-white text-lg leading-none"
            >
              x
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <p className="text-sm text-[#555] text-center mt-8">
                Tell me about organizations in the Armenian innovation ecosystem
                and I&apos;ll add them to the map.
              </p>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#3b82f6]/20 text-[#ccc]"
                      : "bg-[#1e2235] text-[#ccc]"
                  }`}
                >
                  {msg.parts.map((part, i) => {
                    if (part.type === "text") {
                      return (
                        <span key={i} className="whitespace-pre-wrap">
                          {part.text}
                        </span>
                      );
                    }
                    if (part.type === "tool-add_entity") {
                      const p = part as any;
                      const result = p.result ?? p.output ?? p.data;
                      if (!result) return null;
                      return (
                        <div
                          key={i}
                          className={`mt-2 px-3 py-2 rounded-lg text-xs ${
                            result.success
                              ? "bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/30"
                              : "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/30"
                          }`}
                        >
                          {result.success ? "\u2713" : "\u2717"} {result.message}
                        </div>
                      );
                    }
                    // Log unknown part types for debugging
                    if (part.type !== "text" && part.type !== "tool-add_entity") {
                      console.log("[chat] unknown part type:", part.type, part);
                    }
                    return null;
                  })}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-[#252838] shrink-0">
            <div className="flex gap-2">
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Describe an entity..."
                className="flex-1 bg-[#1e2235] border border-[#252838] rounded-lg px-3 py-2 text-sm text-[#ccc] placeholder-[#555] focus:outline-none focus:border-[#3b82f6]"
              />
              <button
                onClick={handleSend}
                className="px-3 py-2 bg-[#3b82f6] text-white rounded-lg text-sm hover:bg-[#2563eb] transition-colors shrink-0"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
