"use client";

import {
  useEffect,
  useRef,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { OTP_LENGTH } from "@/lib/constants";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  label?: string;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  onComplete?: (code: string) => void;
  className?: string;
}

export function OtpInput({
  value,
  onChange,
  length = OTP_LENGTH,
  label,
  error,
  disabled = false,
  autoFocus = true,
  onComplete,
  className,
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const lastCompletedRef = useRef<string>("");

  const digits = value.replace(/\D/g, "").slice(0, length);
  const cells = Array.from({ length }, (_, idx) => digits[idx] ?? "");

  useEffect(() => {
    if (autoFocus && !disabled) {
      inputRefs.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  function emit(nextDigits: string) {
    const cleaned = nextDigits.replace(/\D/g, "").slice(0, length);
    onChange(cleaned);
    if (cleaned.length === length) {
      if (lastCompletedRef.current !== cleaned) {
        lastCompletedRef.current = cleaned;
        onComplete?.(cleaned);
      }
    } else {
      lastCompletedRef.current = "";
    }
  }

  function focusBox(index: number) {
    const clamped = Math.max(0, Math.min(length - 1, index));
    inputRefs.current[clamped]?.focus();
  }

  function handleChange(index: number, e: ChangeEvent<HTMLInputElement>) {
    const incoming = e.target.value.replace(/\D/g, "");
    if (!incoming) {
      const next = cells.slice();
      next[index] = "";
      emit(next.join(""));
      return;
    }

    // Handle multi-digit SMS autofill or fast paste via input event
    if (incoming.length > 1) {
      const merged = (digits.slice(0, index) + incoming).slice(0, length);
      emit(merged);
      focusBox(Math.min(merged.length, length - 1));
      return;
    }

    const next = cells.slice();
    // Snap to next sequential empty slot if earlier slot is unfilled
    const targetIdx = index > digits.length ? digits.length : index;
    next[targetIdx] = incoming[0];
    const joined = next.join("");
    emit(joined);
    if (targetIdx < length - 1) {
      focusBox(targetIdx + 1);
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (cells[index]) {
        e.preventDefault();
        const next = cells.slice();
        next[index] = "";
        emit(next.join(""));
        return;
      }
      if (index > 0) {
        e.preventDefault();
        const next = cells.slice();
        next[index - 1] = "";
        emit(next.join(""));
        focusBox(index - 1);
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusBox(Math.min(index + 1, digits.length));
    } else if (e.key === "Home") {
      e.preventDefault();
      focusBox(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusBox(Math.max(0, digits.length - 1));
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    emit(pasted);
    focusBox(Math.min(pasted.length, length - 1));
  }

  return (
    <div className={cn("w-full", className)}>
      {label && (
        <p className="mb-2 text-xs font-medium text-ink">{label}</p>
      )}

      <motion.div
        animate={error ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.3, ease: EASE_SLEEK }}
        role="group"
        aria-label={label ?? `${length}-digit verification code`}
        className="grid grid-cols-6 gap-2 sm:gap-2.5"
      >
        {cells.map((char, idx) => {
          const filled = Boolean(char);
          return (
            <motion.input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? "one-time-code" : "off"}
              maxLength={length}
              disabled={disabled}
              value={char}
              aria-label={`Digit ${idx + 1} of ${length}`}
              aria-invalid={Boolean(error)}
              onFocus={(e) => {
                if (idx > digits.length) {
                  focusBox(digits.length);
                  return;
                }
                e.currentTarget.select();
              }}
              onChange={(e) => handleChange(idx, e)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              animate={{ scale: filled ? 1.02 : 1 }}
              transition={{ duration: 0.14, ease: EASE_SLEEK }}
              className={cn(
                "h-12 w-full rounded-xl border text-center text-lg font-semibold tabular-nums outline-none transition-all duration-150 sm:h-14 sm:text-xl disabled:cursor-not-allowed disabled:opacity-55",
                error
                  ? "border-red-400 bg-red-50/40 text-red-900 focus:border-red-500 focus:ring-3 focus:ring-red-500/12"
                  : filled
                    ? "border-gold/70 bg-gold-soft/60 text-ink focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/18"
                    : "border-border bg-canvas text-ink hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/18"
              )}
            />
          );
        })}
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        {error && (
          <motion.p
            key={error}
            role="alert"
            initial={{ opacity: 0, y: -4, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -3, height: 0 }}
            transition={{ duration: 0.2, ease: EASE_SLEEK }}
            className="overflow-hidden pt-2 text-[11px] font-medium text-red-600"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}