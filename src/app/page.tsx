// src/app/page.tsx
"use client";

import { useState, useCallback } from "react";
import { MindMap } from "@/components/mind-map";
import { DetailPanel } from "@/components/detail-panel";
import { ChatPopover } from "@/components/chat-popover";
import { FaqModal } from "@/components/faq-modal";
import type { EntityDetail } from "@/lib/types";

const CATEGORY_COLORS: Record<string, string> = {
  Startups: "#3b82f6",
  "VCs / Investment": "#8b5cf6",
  Accelerators: "#f59e0b",
  Government: "#ef4444",
  Academia: "#10b981",
  NGOs: "#ec4899",
};

export default function Home() {
  const [selectedEntity, setSelectedEntity] = useState<EntityDetail | null>(
    null
  );
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleNodeClick = useCallback(
    async (nodeType: string, entityId?: number, personName?: string) => {
      if (!entityId) return;
      const res = await fetch(`/api/entities/${entityId}`);
      if (!res.ok) return;
      const entity: EntityDetail = await res.json();
      setSelectedEntity(entity);
      setSelectedPerson(nodeType === "person" ? (personName ?? null) : null);
    },
    []
  );

  const handleClose = useCallback(() => {
    setSelectedEntity(null);
    setSelectedPerson(null);
  }, []);

  const handleSelectEntity = useCallback(async (entityId: number) => {
    const res = await fetch(`/api/entities/${entityId}`);
    if (!res.ok) return;
    const entity: EntityDetail = await res.json();
    setSelectedEntity(entity);
    setSelectedPerson(null);
  }, []);

  const handleEntityAdded = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  return (
    <div className="flex h-screen">
      {/* Map area */}
      <div className="flex-1 relative min-w-0">
        {/* Header overlay */}
        <div
          className="absolute top-0 left-0 right-0 p-5 z-10 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(15,17,23,0.95) 0%, transparent 100%)",
          }}
        >
          <h1 className="text-lg font-semibold text-white">
            Armenia Innovation Ecosystem
          </h1>
          <p className="text-sm text-[#888] mt-1">
            Click any node to view details. Scroll to zoom. Drag to pan.
          </p>
        </div>

        <MindMap onNodeClick={handleNodeClick} refreshKey={refreshKey} />
        <FaqModal />

        {/* Legend */}
        <div className="absolute bottom-5 left-5 bg-[#161822]/90 border border-[#252838] rounded-lg p-3 z-10">
          <h4 className="text-[11px] uppercase tracking-wider text-[#666] mb-2">
            Categories
          </h4>
          <div className="space-y-1">
            {Object.entries(CATEGORY_COLORS).map(([name, color]) => (
              <div
                key={name}
                className="flex items-center gap-2 text-xs text-[#aaa]"
              >
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {name}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detail panel */}
      <DetailPanel
        entity={selectedEntity}
        personName={selectedPerson}
        onClose={handleClose}
        onSelectEntity={handleSelectEntity}
      />

      {/* Chat */}
      <ChatPopover onEntityAdded={handleEntityAdded} />
    </div>
  );
}
