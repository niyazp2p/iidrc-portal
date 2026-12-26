"use client";

import {
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus, X } from "lucide-react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export const SPECIALIZATION_PRESETS = [
  "NBFC Loans",
  "Vehicle Finance",
  "MSME Credit",
  "Personal Loans",
  "Consumer Durables",
  "Commercial Contracts",
  "Supply Chain Finance",
] as const;

export interface SpecializationChipsProps {
  value: string[];
  onChange: (next: string[]) => void;
  maxItems?: number;
  disabled?: boolean;
  label?: string;
}

export function SpecializationChips({
  value,
  onChange,
  maxItems = 25,
  disabled = false,
  label = "Specializations (optional)",
}: SpecializationChipsProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [hint, setHint] = useState<string | null>(null);

  function addMany(rawItems: string[]) {
    if (disabled) return;
    const next = [...value];
    let duplicateHit = false;

    for (const raw of rawItems) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      if (next.length >= maxItems) break;
      const exists = next.some(
        (item) => item.toLowerCase() === cleaned.toLowerCase()
      );
      if (exists) {
        duplicateHit = true;
        continue;
      }
      next.push(cleaned);
    }

    if (next.length !== value.length) {
      onChange(next);
      setHint(null);
    } else if (duplicateHit) {
      setHint("Already added.");
    }
    setDraft("");
  }

  function addTag(raw: string) {
    addMany([raw]);
  }

  function removeTag(target: string) {
    if (disabled) return;
    setHint(null);
    onChange(value.filter((item) => item !== target));
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (draft.trim()) addTag(draft);
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      removeTag(value[value.length - 1]);
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (text.includes(",") || text.includes("\n")) {
      e.preventDefault();
      addMany(text.split(/[,\n]+/));
    }
  }

  const unusedPresets = SPECIALIZATION_PRESETS.filter(
    (preset) =>
      !value.some((item) => item.toLowerCase() === preset.toLowerCase())
  );
  const atLimit = value.length >= maxItems;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={inputId} className="font-medium text-ink">
          {label}
        </label>
        <div className="flex items-center gap-2.5">
          {value.length > 0 && !disabled && (
            <button
              type="button"
              onClick={() => {
                setHint(null);
                onChange([]);
                inputRef.current?.focus();
              }}
              className="text-[11px] font-medium text-ink-muted underline decoration-border underline-offset-4 transition-colors hover:text-ink cursor-pointer"
            >
              Clear all
            </button>
          )}
          <span className="tabular-nums text-[10.5px] text-ink-muted">
            {value.length} / {maxItems}
          </span>
        </div>
      </div>

      {/* Selected chips + inline input */}
      <div
        onClick={() => {
          if (!disabled) inputRef.current?.focus();
        }}
        className={cn(
          "flex min-h-[46px] flex-wrap items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-2 transition-colors focus-within:border-gold focus-within:bg-surface focus-within:ring-3 focus-within:ring-gold/15",
          !disabled && "cursor-text",
          disabled && "opacity-60"
        )}
      >
        <AnimatePresence initial={false}>
          {value.map((tag) => (
            <motion.span
              key={tag}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.14, ease: EASE_SLEEK }}
              className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold-soft/85 px-2.5 py-1 text-[11px] font-semibold text-ink"
            >
              <span>{tag}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeTag(tag);
                  }}
                  aria-label={`Remove ${tag}`}
                  className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-gold/25 hover:text-ink cursor-pointer"
                >
                  <X strokeWidth={2} className="h-2.5 w-2.5" />
                </button>
              )}
            </motion.span>
          ))}
        </AnimatePresence>

        <div className="flex min-w-[140px] flex-1 items-center gap-1.5">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            value={draft}
            disabled={disabled || atLimit}
            onChange={(e) => {
              setDraft(e.target.value);
              if (hint) setHint(null);
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onBlur={() => {
              if (draft.trim()) addTag(draft);
            }}
            placeholder={
              atLimit
                ? "Limit reached"
                : value.length === 0
                  ? "Type a specialty and press Enter…"
                  : "Add another…"
            }
            className="w-full bg-transparent px-1 py-0.5 text-xs text-ink placeholder:text-ink-muted/60 outline-none"
          />

          {draft.trim().length > 0 && !disabled && !atLimit && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addTag(draft)}
              className="shrink-0 rounded-lg border border-gold/40 bg-gold-soft px-2 py-0.5 text-[10.5px] font-semibold text-gold-hover transition-colors hover:bg-gold hover:text-white cursor-pointer"
            >
              Add
            </button>
          )}
        </div>
      </div>

      {hint && (
        <p className="text-[11px] font-medium text-amber-700">{hint}</p>
      )}

      {/* Quick preset pills */}
      {!disabled && unusedPresets.length > 0 && !atLimit && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] font-medium text-ink-muted">
            Quick add:
          </span>
          {unusedPresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => addTag(preset)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[10.5px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:bg-gold-soft/55 hover:text-ink cursor-pointer"
            >
              <Plus strokeWidth={1.75} className="h-2.5 w-2.5 text-gold-hover" />
              <span>{preset}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}