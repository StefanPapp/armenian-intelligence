"use client";

import { useState } from "react";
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

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const diffSec = Math.round((Date.now() - then) / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 30) return `${diffDay} day${diffDay === 1 ? "" : "s"} ago`;
  const diffMo = Math.round(diffDay / 30);
  if (diffMo < 12) return `${diffMo} month${diffMo === 1 ? "" : "s"} ago`;
  const diffYr = Math.round(diffMo / 12);
  return `${diffYr} year${diffYr === 1 ? "" : "s"} ago`;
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
  const selectedPerson = isPersonView
    ? entity.affiliatedPeople.find((p) => p.name === personName)
    : null;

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
        {isPersonView && selectedPerson ? (
          <PersonDetailView key={`${selectedPerson.id}-${selectedPerson.title ?? ""}-${selectedPerson.linkedinUrl ?? ""}`} person={selectedPerson} color={color} />
        ) : isPersonView ? (
          <p className="text-sm text-[#666]">Person not found.</p>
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
                <ul className="space-y-2">
                  {entity.affiliatedPeople.map((person) => (
                    <PersonCard
                      key={`${person.id}-${person.title ?? ""}-${person.linkedinUrl ?? ""}`}
                      person={person}
                      color={color}
                    />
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

function PersonCard({
  person,
  color,
}: {
  person: EntityDetail["affiliatedPeople"][number];
  color: string;
}) {
  const [lookupState, setLookupState] = useState<
    "idle" | "loading" | "done" | "error"
  >("idle");
  const [localPerson, setLocalPerson] = useState(person);

  const handleLookup = async () => {
    setLookupState("loading");
    try {
      const res = await fetch(`/api/people/${person.id}/lookup`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Lookup failed");
      }
      const data = await res.json();
      setLocalPerson({
        ...localPerson,
        title: data.title,
        bio: data.bio,
        linkedinUrl: data.linkedinUrl,
        lookupUpdatedAt: data.lookupUpdatedAt,
      });
      setLookupState("done");
    } catch {
      setLookupState("error");
    }
  };

  const hasDetails = localPerson.title || localPerson.bio || localPerson.linkedinUrl;
  const buttonLabel = hasDetails ? "Update" : "Lookup";

  return (
    <li className="p-3 rounded-lg bg-[#1e2235]">
      <div className="flex items-center gap-2">
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
          style={{ backgroundColor: color }}
        >
          {getInitials(localPerson.name)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm text-[#ccc]">{localPerson.name}</div>
          {localPerson.title && (
            <div className="text-xs text-[#888] truncate">
              {localPerson.title}
            </div>
          )}
        </div>
        <button
          onClick={handleLookup}
          disabled={lookupState === "loading"}
          className="shrink-0 px-2 py-1 text-[10px] rounded bg-[#252838] text-[#3b82f6] hover:bg-[#3b82f6] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-wait"
        >
          {lookupState === "loading" ? "..." : buttonLabel}
        </button>
      </div>

      {localPerson.bio && (
        <p className="mt-2 text-xs text-[#888] leading-relaxed">
          {localPerson.bio}
        </p>
      )}

      {localPerson.linkedinUrl && (
        <a
          href={localPerson.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-xs text-[#3b82f6] hover:underline"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
          </svg>
          LinkedIn
        </a>
      )}

      {localPerson.lookupUpdatedAt && (
        <p
          className="mt-2 text-[10px] text-[#666]"
          title={localPerson.lookupUpdatedAt}
        >
          Updated {formatRelative(localPerson.lookupUpdatedAt)}
        </p>
      )}

      {lookupState === "error" && (
        <p className="mt-2 text-xs text-[#ef4444]">
          Lookup failed. Check API keys.
        </p>
      )}
    </li>
  );
}

function PersonDetailView({
  person,
  color,
}: {
  person: EntityDetail["affiliatedPeople"][number];
  color: string;
}) {
  const [lookupState, setLookupState] = useState<
    "idle" | "loading" | "done" | "error"
  >("idle");
  const [localPerson, setLocalPerson] = useState(person);

  const handleLookup = async () => {
    setLookupState("loading");
    try {
      const res = await fetch(`/api/people/${person.id}/lookup`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Lookup failed");
      const data = await res.json();
      setLocalPerson({
        ...localPerson,
        title: data.title,
        bio: data.bio,
        linkedinUrl: data.linkedinUrl,
        lookupUpdatedAt: data.lookupUpdatedAt,
      });
      setLookupState("done");
    } catch {
      setLookupState("error");
    }
  };

  const hasDetails = localPerson.title || localPerson.bio || localPerson.linkedinUrl;
  const buttonLabel = hasDetails
    ? "Update from the web"
    : "Lookup on the web";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold text-white shrink-0"
          style={{ backgroundColor: color }}
        >
          {getInitials(localPerson.name)}
        </div>
        <div>
          <div className="text-base text-white font-medium">
            {localPerson.name}
          </div>
          {localPerson.title && (
            <div className="text-sm text-[#888]">{localPerson.title}</div>
          )}
        </div>
      </div>

      {localPerson.bio && (
        <Field label="Bio" value={localPerson.bio} />
      )}

      {localPerson.linkedinUrl && (
        <div>
          <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
            LinkedIn
          </div>
          <a
            href={localPerson.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-[#3b82f6] hover:underline break-all"
          >
            {localPerson.linkedinUrl}
          </a>
        </div>
      )}

      <div className="pt-2">
        <button
          onClick={handleLookup}
          disabled={lookupState === "loading"}
          className="w-full px-4 py-2 text-sm rounded-lg bg-[#252838] text-[#3b82f6] hover:bg-[#3b82f6] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-wait"
        >
          {lookupState === "loading" ? "Searching the web..." : buttonLabel}
        </button>
        {localPerson.lookupUpdatedAt && (
          <p
            className="mt-2 text-xs text-[#666] text-center"
            title={localPerson.lookupUpdatedAt}
          >
            Updated {formatRelative(localPerson.lookupUpdatedAt)}
          </p>
        )}
        {lookupState === "error" && (
          <p className="mt-2 text-xs text-[#ef4444] text-center">
            Lookup failed. Check FIRECRAWL_API_KEY and ANTHROPIC_API_KEY.
          </p>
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
