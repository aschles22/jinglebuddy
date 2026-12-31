"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

export type TabOption<T extends string> = { id: T; label: string; count?: number; countLabel?: string };

export function Tabs<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: TabOption<T>[];
  selected: T;
  onSelect: (id: T) => void;
}) {
  const list = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent, index: number) {
    const last = options.length - 1;
    const next =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    onSelect(options[next].id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <div ref={list} role="tablist" aria-label="Parent home sections" className="flex gap-1 rounded-2xl border border-landing-kraft bg-landing-paper p-1 shadow-md">
      {options.map((option, index) => {
        const active = option.id === selected;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            id={`tab-${option.id}`}
            aria-selected={active}
            aria-controls={`panel-${option.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(option.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`flex min-h-11 flex-auto flex-wrap items-center justify-center gap-x-1.5 rounded-xl px-1.5 text-sm sm:flex-1 font-semibold focus-visible:outline-3 focus-visible:outline-landing-gold sm:text-base ${active ? "bg-landing-pine text-landing-cream" : "text-landing-pine hover:bg-landing-cream"}`}
          >
            {option.label}
            {!!option.count && (
              <span className="rounded-full bg-landing-gold px-2 text-sm text-landing-ink">
                {option.count}
                <span className="sr-only"> {option.countLabel}</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ id, selected, children }: { id: string; selected: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={id !== selected} className="space-y-5">
      {children}
    </div>
  );
}
