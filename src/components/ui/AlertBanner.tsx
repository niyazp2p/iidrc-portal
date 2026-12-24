"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Lock,
  X,
} from "lucide-react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "error" | "locked";

export interface AlertBannerProps {
  open?: boolean;
  variant?: AlertVariant;
  title?: string;
  message: string;
  requestId?: string | null;
  retryAfterSeconds?: number | null;
  onCountdownComplete?: () => void;
  onDismiss?: () => void;
  action?: ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<
  AlertVariant,
  { wrapper: string; icon: string; bar: string; Icon: typeof Info }
> = {
  info: {
    wrapper: "border-gold/30 bg-gold-soft text-ink",
    icon: "text-gold-hover",
    bar: "bg-gold",
    Icon: Info,
  },
  success: {
    wrapper: "border-emerald-200 bg-emerald-50/80 text-emerald-950",
    icon: "text-emerald-600",
    bar: "bg-emerald-500",
    Icon: CheckCircle2,
  },
  warning: {
    wrapper: "border-amber-200 bg-amber-50/85 text-amber-950",
    icon: "text-amber-600",
    bar: "bg-amber-500",
    Icon: AlertTriangle,
  },
  error: {
    wrapper: "border-red-200 bg-red-50/80 text-red-950",
    icon: "text-red-600",
    bar: "bg-red-500",
    Icon: AlertCircle,
  },
  locked: {
    wrapper: "border-ink/15 bg-ink/[0.04] text-ink",
    icon: "text-ink",
    bar: "bg-ink",
    Icon: Lock,
  },
};

function formatCountdown(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AlertBanner({
  open = true,
  variant = "error",
  title,
  message,
  requestId,
  retryAfterSeconds = null,
  onCountdownComplete,
  onDismiss,
  action,
  className,
}: AlertBannerProps) {
  const { wrapper, icon, bar, Icon } = VARIANT_STYLES[variant];
  const [remaining, setRemaining] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const onCompleteRef = useRef(onCountdownComplete);
  onCompleteRef.current = onCountdownComplete;

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open || !retryAfterSeconds || retryAfterSeconds <= 0) {
      setRemaining(0);
      return;
    }

    setRemaining(Math.ceil(retryAfterSeconds));

    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onCompleteRef.current?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [open, retryAfterSeconds]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyRequestId() {
    if (!requestId || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(requestId);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable; silently skip
    }
  }

  const total = retryAfterSeconds && retryAfterSeconds > 0 ? retryAfterSeconds : 0;
  const pct = total > 0 ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0;

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          role={variant === "error" || variant === "locked" ? "alert" : "status"}
          aria-live={variant === "error" || variant === "locked" ? "assertive" : "polite"}
          initial={{ opacity: 0, y: -6, height: 0 }}
          animate={{ opacity: 1, y: 0, height: "auto" }}
          exit={{ opacity: 0, y: -4, height: 0 }}
          transition={{ duration: 0.24, ease: EASE_SLEEK }}
          className={cn("overflow-hidden", className)}
        >
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border px-4 py-3.5 text-xs",
              wrapper
            )}
          >
            <div className="flex items-start gap-2.5">
              <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", icon)} />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {title && (
                    <p className="font-semibold tracking-[-0.01em]">{title}</p>
                  )}
                  {remaining > 0 && (
                    <span className="rounded-full bg-surface/80 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-ink border border-border/70">
                      Try again in {formatCountdown(remaining)}
                    </span>
                  )}
                </div>

                <p className={cn("leading-relaxed opacity-90", title && "mt-0.5")}>
                  {message}
                </p>

                {(requestId || action) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-3">
                    {action}
                    {requestId && (
                      <button
                        type="button"
                        onClick={handleCopyRequestId}
                        className="inline-flex items-center gap-1 rounded-md bg-surface/70 px-2 py-0.5 font-mono text-[10px] text-ink-muted border border-border/60 transition-colors hover:text-ink cursor-pointer"
                        title="Copy support reference ID"
                      >
                        {copied ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>Ref: {requestId.slice(0, 8)}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Dismiss notification"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted/70 transition-colors hover:bg-black/5 hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {total > 0 && remaining > 0 && (
              <div className="absolute inset-x-0 bottom-0 h-[2px] bg-black/5">
                <motion.div
                  className={cn("h-full", bar)}
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.9, ease: "linear" }}
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}