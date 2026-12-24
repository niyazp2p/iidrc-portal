"use client";

import { useState, type KeyboardEvent } from "react";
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
  const [draft, setDraft] = useState("");

  function addTag(raw: string) {
    const cleaned = raw.trim();
    if (!cleaned || disabled || value.length >= maxItems) return;
    const exists = value.some(
      (item) => item.toLowerCase() === cleaned.toLowerCase()
    );
    if (exists) {
      setDraft("");
      return;
    }
    onChange([...value, cleaned]);
    setDraft("");
  }

  function removeTag(target: string) {
    if (disabled) return;
    onChange(value.filter((item) => item !== target));
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(draft);
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      removeTag(value[value.length - 1]);
    }
  }

  const unusedPresets = SPECIALIZATION_PRESETS.filter(
    (preset) =>
      !value.some((item) => item.toLowerCase() === preset.toLowerCase())
  );

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor="cm-specialization-input" className="font-medium text-ink">
          {label}
        </label>
        <span className="tabular-nums text-[10px] text-ink-muted">
          {value.length} / {maxItems}
        </span>
      </div>

      {/* Selected chips + inline input */}
      <div
        className={cn(
          "flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-xl border border-border bg-canvas px-2.5 py-2 transition-colors focus-within:border-gold focus-within:bg-surface focus-within:ring-3 focus-within:ring-gold/15",
          disabled && "opacity-60"
        )}
      >
        <AnimatePresence initial={false}>
          {value.map((tag) => (
            <motion.span
              key={tag}
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={{ duration: 0.16, ease: EASE_SLEEK }}
              className="inline-flex items-center gap-1 rounded-full border border-gold/30 bg-gold-soft px-2.5 py-1 text-[11px] font-medium text-ink"
            >
              <span>{tag}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={`Remove ${tag}`}
                  className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-gold/20 hover:text-ink cursor-pointer"
                >
                  <X strokeWidth={1.8} className="h-2.5 w-2.5" />
                </button>
              )}
            </motion.span>
          ))}
        </AnimatePresence>

        <input
          id="cm-specialization-input"
          type="text"
          value={draft}
          disabled={disabled || value.length >= maxItems}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addTag(draft);
          }}
          placeholder={
            value.length >= maxItems
              ? "Limit reached"
              : "Type and press Enter..."
          }
          className="min-w-[140px] flex-1 bg-transparent px-1 py-0.5 text-xs text-ink placeholder:text-ink-muted/55 outline-none"
        />
      </div>

      {/* Quick preset pills */}
      {!disabled && unusedPresets.length > 0 && value.length < maxItems && (
        <div className="flex flex-wrap gap-1.5">
          {unusedPresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => addTag(preset)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/50 hover:bg-gold-soft/50 hover:text-ink cursor-pointer"
            >
              <Plus strokeWidth={1.6} className="h-2.5 w-2.5 text-gold-hover" />
              <span>{preset}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}