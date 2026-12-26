"use client";

import { motion } from "motion/react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface CapacityBarProps {
  totalActive: number;
  maxActive: number;
  utilizationPct: number;
  primaryCount?: number;
  coManagerCount?: number;
  pausedCount?: number;
  compact?: boolean;
  showBreakdown?: boolean;
  className?: string;
}

export function getUtilizationTone(pct: number): {
  bar: string;
  text: string;
  pill: string;
  label: string;
} {
  if (pct >= 100) {
    return {
      bar: "bg-red-600",
      text: "text-red-700",
      pill: "border-red-200 bg-red-50 text-red-700",
      label: "At limit",
    };
  }
  if (pct >= 80) {
    return {
      bar: "bg-amber-500",
      text: "text-amber-700",
      pill: "border-amber-200 bg-amber-50 text-amber-800",
      label: "High load",
    };
  }
  if (pct >= 45) {
    return {
      bar: "bg-gold",
      text: "text-ink",
      pill: "border-gold/35 bg-gold-soft text-gold-hover",
      label: "Balanced",
    };
  }
  return {
    bar: "bg-emerald-600",
    text: "text-emerald-700",
    pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
    label: "Open",
  };
}

export function CapacityBar({
  totalActive,
  maxActive,
  utilizationPct,
  primaryCount,
  coManagerCount,
  pausedCount,
  compact = false,
  showBreakdown = false,
  className,
}: CapacityBarProps) {
  const safeMax = maxActive > 0 ? maxActive : 50;
  const clampedPct = Math.max(0, Math.min(100, utilizationPct));
  const tone = getUtilizationTone(utilizationPct);
  const displayPct = Number.isInteger(utilizationPct)
    ? `${utilizationPct}%`
    : `${utilizationPct.toFixed(1)}%`;

  const remaining = safeMax - totalActive;
  const hasBreakdown =
    showBreakdown &&
    primaryCount !== undefined &&
    coManagerCount !== undefined;

  return (
    <div className={cn("w-full", className)}>
      <div
        className={cn(
          "flex items-center justify-between gap-2 tabular-nums",
          compact ? "text-[11px]" : "text-xs"
        )}
      >
        <div className="flex items-baseline gap-1.5">
          <span className="font-semibold text-ink">
            {totalActive}
            <span className="font-normal text-ink-muted"> / {safeMax}</span>
          </span>
          {!compact && remaining > 0 && (
            <span className="text-[11px] text-ink-muted">
              ({remaining} left)
            </span>
          )}
          {!compact && remaining < 0 && (
            <span className="text-[11px] font-medium text-red-700">
              (+{Math.abs(remaining)} over)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!compact && (
            <span
              className={cn(
                "rounded-full border px-2 py-[1px] text-[10px] font-semibold",
                tone.pill
              )}
            >
              {tone.label}
            </span>
          )}
          <span className={cn("font-semibold", tone.text)}>{displayPct}</span>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={Math.round(utilizationPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${totalActive} of ${safeMax} active cases (${displayPct}, ${tone.label})`}
        title={`${tone.label}: ${totalActive} / ${safeMax} (${displayPct})`}
        className={cn(
          "w-full overflow-hidden rounded-full bg-border/80 ring-1 ring-inset ring-ink/[0.03]",
          compact ? "mt-1.5 h-1.5" : "mt-2 h-2"
        )}
      >
        <motion.div
          initial={false}
          animate={{ width: `${clampedPct}%` }}
          transition={{ duration: 0.35, ease: EASE_SLEEK }}
          className={cn("h-full rounded-full", tone.bar)}
        />
      </div>

      {hasBreakdown && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#111214]" />
            <span className="font-medium text-ink">{primaryCount}</span> primary
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            <span className="font-medium text-ink">{coManagerCount}</span>{" "}
            co-manager
          </span>
          {pausedCount !== undefined && pausedCount > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span className="font-medium text-ink">{pausedCount}</span> on hold
            </span>
          )}
        </div>
      )}
    </div>
  );
}