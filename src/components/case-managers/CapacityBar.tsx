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
  label: string;
} {
  if (pct >= 100) {
    return { bar: "bg-red-600", text: "text-red-700", label: "At limit" };
  }
  if (pct >= 80) {
    return { bar: "bg-amber-500", text: "text-amber-700", label: "High load" };
  }
  if (pct >= 45) {
    return { bar: "bg-gold", text: "text-ink", label: "Balanced" };
  }
  return { bar: "bg-emerald-600", text: "text-ink", label: "Open capacity" };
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
  const widthPct = Math.max(0, Math.min(100, utilizationPct));
  const tone = getUtilizationTone(utilizationPct);
  const displayPct = Number.isInteger(utilizationPct)
    ? `${utilizationPct}%`
    : `${utilizationPct.toFixed(1)}%`;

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
        <span className="font-medium text-ink">
          {totalActive}
          <span className="font-normal text-ink-muted"> / {safeMax}</span>
        </span>
        <span className={cn("font-medium", tone.text)}>{displayPct}</span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={Math.round(utilizationPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${totalActive} of ${safeMax} active cases (${displayPct})`}
        className={cn(
          "w-full overflow-hidden rounded-full bg-border/80",
          compact ? "mt-1 h-1.5" : "mt-1.5 h-2"
        )}
      >
        <motion.div
          initial={false}
          animate={{ width: `${widthPct}%` }}
          transition={{ duration: 0.35, ease: EASE_SLEEK }}
          className={cn("h-full rounded-full", tone.bar)}
        />
      </div>

      {hasBreakdown && (
        <p className="mt-1.5 text-[11px] tabular-nums text-ink-muted">
          {primaryCount} primary · {coManagerCount} co-manager
          {pausedCount && pausedCount > 0 ? ` (${pausedCount} on hold)` : ""}
        </p>
      )}
    </div>
  );
}