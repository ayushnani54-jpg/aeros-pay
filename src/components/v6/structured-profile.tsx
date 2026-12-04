"use client";

import { useRef, useState } from "react";

type ProfileTab = "OVERVIEW" | "EDIT" | "SECURITY" | "COMPANIES";

const TABS: { id: ProfileTab; label: string }[] = [
  { id: "OVERVIEW", label: "Overview" },
  { id: "EDIT", label: "Edit Profile" },
  { id: "SECURITY", label: "Security & Verification" },
  { id: "COMPANIES", label: "Companies & Standing" },
];

export function StructuredProfileTabs({
  overview,
  editProfile,
  security,
  companies,
}: {
  overview: React.ReactNode;
  editProfile: React.ReactNode;
  security: React.ReactNode;
  companies: React.ReactNode;
}) {
  const [tab, setTab] = useState<ProfileTab>("OVERVIEW");
  const tabRefs = useRef<Record<ProfileTab, HTMLButtonElement | null>>({
    OVERVIEW: null,
    EDIT: null,
    SECURITY: null,
    COMPANIES: null,
  });

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextTab = TABS[nextIdx].id;
      setTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  const panelContent: Record<ProfileTab, React.ReactNode> = {
    OVERVIEW: overview,
    EDIT: editProfile,
    SECURITY: security,
    COMPANIES: companies,
  };

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Profile sections"
        className="-mx-1 flex snap-x snap-mandatory gap-1.5 overflow-x-auto border-b border-border px-1 pb-2"
      >
        {TABS.map((t, idx) => {
          const selected = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              id={`profile-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`profile-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`min-h-[40px] shrink-0 snap-start whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 sm:text-sm ${
                selected
                  ? "bg-foreground text-background"
                  : "bg-surface text-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div
        id={`profile-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`profile-tab-${tab}`}
        tabIndex={0}
        className="space-y-5 focus-visible:outline-none"
      >
        {panelContent[tab]}
      </div>
    </div>
  );
}
