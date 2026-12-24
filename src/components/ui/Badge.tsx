import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "neutral"
  | "gold"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "dark";

export type BadgeSize = "sm" | "md";

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  /** @deprecated Kept for compatibility; pulsing dots are intentionally disabled. */
  pulse?: boolean;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, { pill: string; dot: string }> = {
  neutral: {
    pill: "border-border bg-canvas text-ink-muted",
    dot: "bg-ink-muted/65",
  },
  gold: {
    pill: "border-gold/30 bg-gold-soft text-gold-hover",
    dot: "bg-gold",
  },
  success: {
    pill: "border-emerald-200/90 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-600",
  },
  warning: {
    pill: "border-amber-200/90 bg-amber-50 text-amber-800",
    dot: "bg-amber-600",
  },
  danger: {
    pill: "border-red-200/90 bg-red-50 text-red-800",
    dot: "bg-red-600",
  },
  info: {
    pill: "border-sky-200/90 bg-sky-50 text-sky-800",
    dot: "bg-sky-600",
  },
  dark: {
    pill: "border-ink bg-ink text-white",
    dot: "bg-gold",
  },
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-[10px] gap-1.5",
  md: "px-2.5 py-1 text-[11px] gap-1.5",
};

export function Badge({
  children,
  variant = "neutral",
  size = "md",
  dot = false,
  className,
}: BadgeProps) {
  const styles = VARIANT_CLASSES[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border font-medium whitespace-nowrap tracking-[0.01em]",
        styles.pill,
        SIZE_CLASSES[size],
        className
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", styles.dot)}
        />
      )}
      {children}
    </span>
  );
}