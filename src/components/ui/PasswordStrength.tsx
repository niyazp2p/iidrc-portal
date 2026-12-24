"use client";

import { motion } from "motion/react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  BCRYPT_MAX_BYTES,
  getUtf8ByteLength,
  PASSWORD_RULES,
} from "@/lib/validators";

export interface PasswordStrengthProps {
  value: string;
  showRules?: boolean;
  compact?: boolean;
  className?: string;
}

const STRENGTH_META = [
  { label: "", color: "bg-border" },
  { label: "Weak", color: "bg-red-500" },
  { label: "Weak", color: "bg-red-500" },
  { label: "Fair", color: "bg-amber-500" },
  { label: "Good", color: "bg-gold" },
  { label: "Strong", color: "bg-emerald-600" },
] as const;

export function PasswordStrength({
  value,
  showRules = true,
  compact = false,
  className,
}: PasswordStrengthProps) {
  const byteLength = getUtf8ByteLength(value);
  const exceedsBytes = byteLength > BCRYPT_MAX_BYTES;
  const isEmpty = value.length === 0;

  const complexityRules = PASSWORD_RULES.filter((r) => r.id !== "bytes");
  const passedCount = isEmpty
    ? 0
    : complexityRules.filter((rule) => rule.test(value)).length;

  const activeSegments = isEmpty
    ? 0
    : exceedsBytes
      ? 1
      : passedCount <= 1
        ? 1
        : passedCount === 2
          ? 2
          : passedCount === 3
            ? 2
            : passedCount === 4
              ? 3
              : 4;

  const statusLabel = isEmpty
    ? "Password requirements"
    : exceedsBytes
      ? "Exceeds 72-byte limit"
      : STRENGTH_META[passedCount].label;

  const statusBarColor = exceedsBytes
    ? "bg-red-500"
    : STRENGTH_META[passedCount].color;

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-canvas/80",
        compact ? "p-3" : "p-3.5",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span
          className={cn(
            "font-medium transition-colors",
            isEmpty
              ? "text-ink-muted"
              : exceedsBytes
                ? "text-red-600"
                : passedCount === 5
                  ? "text-emerald-700"
                  : passedCount === 4
                    ? "text-gold-hover"
                    : "text-ink"
          )}
        >
          {statusLabel}
        </span>
        <span
          className={cn(
            "tabular-nums font-medium transition-colors",
            exceedsBytes ? "text-red-600" : "text-ink-muted"
          )}
        >
          {byteLength} / {BCRYPT_MAX_BYTES} bytes
        </span>
      </div>

      <div
        className={cn("grid grid-cols-4 gap-1.5", compact ? "mt-1.5" : "mt-2")}
        aria-hidden="true"
      >
        {[1, 2, 3, 4].map((seg) => {
          const filled = seg <= activeSegments;
          return (
            <div
              key={seg}
              className="h-1.5 overflow-hidden rounded-full bg-border/80"
            >
              <motion.div
                initial={false}
                animate={{ scaleX: filled ? 1 : 0 }}
                transition={{ duration: 0.25, ease: EASE_SLEEK }}
                style={{ transformOrigin: "left" }}
                className={cn("h-full w-full rounded-full", statusBarColor)}
              />
            </div>
          );
        })}
      </div>

      {showRules && (
        <ul
          className={cn(
            "grid grid-cols-1 sm:grid-cols-2",
            compact ? "mt-2.5 gap-x-4 gap-y-1" : "mt-3 gap-1.5"
          )}
        >
          {PASSWORD_RULES.map((rule) => {
            const passed = isEmpty ? false : rule.test(value);
            const isByteError = rule.id === "bytes" && exceedsBytes;

            return (
              <li
                key={rule.id}
                className="flex items-center gap-2 text-[11px] leading-snug"
              >
                <span
                  className={cn(
                    "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
                    isByteError
                      ? "border-red-400 bg-red-500 text-white"
                      : passed
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-border bg-surface text-transparent"
                  )}
                >
                  <svg
                    viewBox="0 0 12 12"
                    fill="none"
                    className="h-2.5 w-2.5"
                    aria-hidden="true"
                  >
                    <motion.path
                      d={
                        isByteError
                          ? "M3.5 3.5L8.5 8.5M8.5 3.5L3.5 8.5"
                          : "M2.5 6.25L5 8.75L9.5 3.5"
                      }
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={false}
                      animate={{
                        pathLength: passed || isByteError ? 1 : 0,
                        opacity: passed || isByteError ? 1 : 0,
                      }}
                      transition={{ duration: 0.2, ease: EASE_SLEEK }}
                    />
                  </svg>
                </span>
                <span
                  className={cn(
                    "truncate transition-colors duration-200",
                    isByteError
                      ? "font-medium text-red-600"
                      : passed
                        ? "text-ink"
                        : "text-ink-muted"
                  )}
                >
                  {rule.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}