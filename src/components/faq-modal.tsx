"use client";

import { useState } from "react";

const FAQ_ITEMS = [
  {
    q: "What is the Armenia Innovation Ecosystem Map?",
    a: "An interactive mind map visualizing the key players in Armenia's tech and innovation space — startups, VCs, accelerators, government bodies, universities, and NGOs. Click any node to see details.",
  },
  {
    q: "How do I navigate the map?",
    a: "Scroll to zoom in/out. Click and drag to pan. Click a category node to collapse/expand its branch. Click an entity or person node to open the detail panel.",
  },
  {
    q: "How do I add a new organization?",
    a: "Open the chat (blue button, bottom-right) and describe the organization. For example: \"Add a startup called DataFlow AI, they do data pipeline automation, founded by Ara Petrosyan.\" The chatbot will add it immediately.",
  },
  {
    q: "Can I edit or delete entities?",
    a: "Yes, via the chatbot. Examples: \"Delete Sololearn\", \"Change TUMO's relevance to High\", \"Add Armen Petrosyan to PicsArt\", \"Rename Hovhannes Tamrazian to Hovhannes Avoyan in PicsArt\".",
  },
  {
    q: "How does undo work?",
    a: "After any change, type \"undo\" in the chat to reverse the last action. Only the most recent action can be undone.",
  },
  {
    q: "What does the Lookup button do?",
    a: "Click \"Lookup\" next to a person's name to search the web for their professional info — title, bio, and LinkedIn profile. This uses Firecrawl and Claude to extract structured data.",
  },
  {
    q: "Can the chatbot search the web?",
    a: "Yes. Ask it to find team members, websites, or other info. For example: \"Find the founders of FAST Foundation and add them.\" It will search, extract names, and add them to the map.",
  },
  {
    q: "Where is the data stored?",
    a: "In a local SQLite database (db/ecosystem.db). The data is seeded with dummy entries on first load. Changes made via the chatbot persist across page reloads.",
  },
];

export function FaqModal() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="absolute top-5 right-5 z-20 w-8 h-8 rounded-full bg-[#252838]/80 border border-[#252838] text-[#666] hover:text-white hover:border-[#3b82f6] flex items-center justify-center transition-colors"
        title="Help / FAQ"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-[520px] max-h-[80vh] bg-[#161822] border border-[#252838] rounded-xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#252838] shrink-0">
              <h2 className="text-base font-semibold text-white">
                Frequently Asked Questions
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="text-[#666] hover:text-white text-xl leading-none"
              >
                x
              </button>
            </div>

            {/* FAQ list */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {FAQ_ITEMS.map((item, i) => (
                <div key={i}>
                  <h3 className="text-sm font-medium text-[#e0e0e0] mb-1">
                    {item.q}
                  </h3>
                  <p className="text-sm text-[#888] leading-relaxed">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
