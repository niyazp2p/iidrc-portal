"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus, X } from "lucide-react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface ChipListInputProps {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  presets?: readonly string[];
  maxItems?: number;
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
  lowercase?: boolean;
  validateItem?: (item: string) => string | null;
}

export function ChipListInput({
  label,
  value,
  onChange,
  presets = [],
  maxItems = 25,
  placeholder = "Type and press Enter...",
  hint,
  disabled = false,
  lowercase = false,
  validateItem,
}: ChipListInputProps) {
  const inputId = useId();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function addItem(raw: string) {
    const cleaned = lowercase ? raw.trim().toLowerCase() : raw.trim();
    if (!cleaned || disabled) return;

    if (value.length >= maxItems) {
      setError(`Maximum of ${maxItems} entries reached.`);
      return;
    }

    if (validateItem) {
      const validationMsg = validateItem(cleaned);
      if (validationMsg) {
        setError(validationMsg);
        return;
      }
    }

    const exists = value.some(
      (item) => item.toLowerCase() === cleaned.toLowerCase()
    );
    if (exists) {
      setDraft("");
      setError(null);
      return;
    }

    onChange([...value, cleaned]);
    setDraft("");
    setError(null);
  }

  function removeItem(target: string) {
    if (disabled) return;
    onChange(value.filter((item) => item !== target));
    if (error) setError(null);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addItem(draft);
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      removeItem(value[value.length - 1]);
    }
  }

  const unusedPresets = presets.filter(
    (preset) =>
      !value.some((item) => item.toLowerCase() === preset.toLowerCase())
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={inputId} className="font-medium text-ink">
          {label}
        </label>
        <span className="tabular-nums text-[10px] text-ink-muted">
          {value.length} / {maxItems}
        </span>
      </div>

      <div
        className={cn(
          "flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-xl border bg-canvas px-2.5 py-2 transition-colors focus-within:bg-surface focus-within:ring-3",
          error
            ? "border-red-400 focus-within:border-red-500 focus-within:ring-red-500/12"
            : "border-border focus-within:border-gold focus-within:ring-gold/15",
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
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-gold/30 bg-gold-soft px-2.5 py-1 text-[11px] font-medium text-ink"
            >
              <span className="truncate">{tag}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeItem(tag)}
                  aria-label={`Remove ${tag}`}
                  className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-gold/20 hover:text-ink cursor-pointer"
                >
                  <X strokeWidth={1.8} className="h-2.5 w-2.5" />
                </button>
              )}
            </motion.span>
          ))}
        </AnimatePresence>

        <input
          id={inputId}
          type="text"
          value={draft}
          disabled={disabled || value.length >= maxItems}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addItem(draft);
          }}
          placeholder={value.length >= maxItems ? "Limit reached" : placeholder}
          className="min-w-[150px] flex-1 bg-transparent px-1 py-0.5 text-xs text-ink placeholder:text-ink-muted/55 outline-none"
        />
      </div>

      {error ? (
        <p role="alert" className="text-[11px] font-medium text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="text-[11px] text-ink-muted">{hint}</p>
      )}

      {!disabled && unusedPresets.length > 0 && value.length < maxItems && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {unusedPresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => addItem(preset)}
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