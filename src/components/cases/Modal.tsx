"use client";

import { useEffect, useId, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: "dialog" | "drawer";
  size?: "sm" | "md" | "lg" | "xl";
}

const DIALOG_WIDTH = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-3xl",
} as const;

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  variant = "dialog",
  size = "md",
}: ModalProps) {
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            "fixed inset-0 z-[70] flex",
            variant === "drawer"
              ? "justify-end"
              : "items-center justify-center p-4"
          )}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#111214]/50 backdrop-blur-[2px]"
          />

          <motion.div
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={subtitle ? subtitleId : undefined}
            initial={
              variant === "drawer"
                ? { x: "100%" }
                : { opacity: 0, scale: 0.97, y: 8 }
            }
            animate={
              variant === "drawer"
                ? { x: 0 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              variant === "drawer"
                ? { x: "100%" }
                : { opacity: 0, scale: 0.97, y: 6 }
            }
            transition={{ duration: 0.24, ease: EASE_SLEEK }}
            className={cn(
              "relative z-10 flex flex-col bg-surface shadow-2xl ring-1 ring-ink/[0.06]",
              variant === "drawer"
                ? "h-[100svh] w-full max-w-2xl border-l border-border"
                : cn(
                    "max-h-[90svh] w-full overflow-hidden rounded-2xl border border-border",
                    DIALOG_WIDTH[size]
                  )
            )}
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-surface px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="text-base font-semibold tracking-[-0.015em] text-ink"
                >
                  {title}
                </h2>
                {subtitle && (
                  <p
                    id={subtitleId}
                    className="mt-0.5 text-xs leading-relaxed text-ink-muted"
                  >
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-canvas hover:text-ink cursor-pointer"
              >
                <X strokeWidth={1.65} className="h-4 w-4" />
              </button>
            </div>

            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto px-5 py-5 sm:px-6"
            >
              {children}
            </div>

            {footer && (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-border bg-canvas/75 px-5 py-3.5 sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}