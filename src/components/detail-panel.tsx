"use client";

import type { EntityDetail } from "@/lib/types";

const CATEGORY_COLORS: Record<string, string> = {
  Startups: "#3b82f6",
  "VCs / Investment": "#8b5cf6",
  Accelerators: "#f59e0b",
  Government: "#ef4444",
  Academia: "#10b981",
  NGOs: "#ec4899",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface DetailPanelProps {
  entity: EntityDetail | null;
  personName: string | null;
  onClose: () => void;
  onSelectEntity: (entityId: number) => void;
}

export function DetailPanel({
  entity,
  personName,
  onClose,
  onSelectEntity,
}: DetailPanelProps) {
  if (!entity) return null;

  const isPersonView = personName !== null;
  const color = CATEGORY_COLORS[entity.category] ?? "#666";

  return (
    <div className="w-[380px] shrink-0 bg-[#161822] border-l border-[#252838] flex flex-col overflow-y-auto">
      {/* Header */}
      <div className="p-5 border-b border-[#252838] relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#666] hover:text-white text-xl leading-none"
        >
          x
        </button>
        <h2 className="text-xl font-semibold text-white pr-8">
          {isPersonView ? personName : entity.name}
        </h2>
        {isPersonView ? (
          <button
            onClick={() => onSelectEntity(entity.id)}
            className="text-sm mt-2 hover:underline"
            style={{ color }}
          >
            Affiliated with: {entity.name}
          </button>
        ) : (
          <span
            className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-medium"
            style={{
              backgroundColor: `${color}20`,
              color,
            }}
          >
            {entity.category}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">
        {isPersonView ? (
          <p className="text-sm text-[#666]">
            Person details will be available in a future version.
          </p>
        ) : (
          <>
            {entity.role && <Field label="Role" value={entity.role} />}

            {entity.relevance && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Relevance
                </div>
                <div
                  className="text-sm"
                  style={{
                    color:
                      entity.relevance === "High"
                        ? "#10b981"
                        : entity.relevance === "Medium"
                          ? "#f59e0b"
                          : "#666",
                  }}
                >
                  {entity.relevance}
                </div>
              </div>
            )}

            {entity.website && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Website
                </div>
                <a
                  href={entity.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#3b82f6] hover:underline break-all"
                >
                  {entity.website}
                </a>
              </div>
            )}

            {entity.tags.length > 0 && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Tags
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entity.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded text-xs bg-[#252838] text-[#aaa]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {entity.tracking && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Tracking
                </div>
                <span
                  className="inline-block px-3 py-1 rounded-full text-xs"
                  style={{
                    backgroundColor:
                      entity.tracking === "Active"
                        ? "rgba(16,185,129,0.15)"
                        : entity.tracking === "Watching"
                          ? "rgba(245,158,11,0.15)"
                          : "rgba(102,102,102,0.15)",
                    color:
                      entity.tracking === "Active"
                        ? "#10b981"
                        : entity.tracking === "Watching"
                          ? "#f59e0b"
                          : "#666",
                  }}
                >
                  {entity.tracking}
                </span>
              </div>
            )}

            {entity.lastVerified && (
              <Field label="Last Verified" value={entity.lastVerified} />
            )}

            {entity.notes && <Field label="Notes" value={entity.notes} />}

            {entity.affiliatedPeople.length > 0 && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Affiliated People
                </div>
                <ul className="space-y-1">
                  {entity.affiliatedPeople.map((person) => (
                    <li
                      key={person.id}
                      className="flex items-center gap-2 p-2 rounded-lg bg-[#1e2235] text-sm text-[#ccc]"
                    >
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                        style={{ backgroundColor: color }}
                      >
                        {getInitials(person.name)}
                      </div>
                      {person.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
        {label}
      </div>
      <div className="text-sm text-[#ccc] leading-relaxed">{value}</div>
    </div>
  );
}
