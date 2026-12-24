"use client";

import { forwardRef, type ReactNode } from "react";
import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { Loader2 } from "lucide-react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "dark"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";
export type ButtonStatus = "idle" | "loading" | "success";

export interface ButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  status?: ButtonStatus;
  loading?: boolean;
  loadingText?: string;
  successText?: string;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gold text-white shadow-soft hover:bg-gold-hover border border-transparent",
  secondary:
    "bg-surface text-ink border border-border shadow-xs hover:border-gold/60 hover:bg-gold-soft/45",
  dark:
    "bg-ink text-white border border-transparent shadow-soft hover:bg-ink/90",
  ghost:
    "bg-transparent text-ink-muted border border-transparent hover:bg-surface hover:text-ink",
  danger:
    "bg-red-600 text-white border border-transparent shadow-xs hover:bg-red-700",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-xs gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-7 text-sm gap-2",
};

function SuccessCheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <motion.path
        d="M3.25 8.5L6.5 11.75L12.75 4.75"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.28, ease: EASE_SLEEK }}
      />
    </svg>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      children,
      className,
      variant = "primary",
      size = "md",
      status,
      loading = false,
      loadingText = "Please wait...",
      successText = "Done",
      fullWidth = false,
      disabled,
      type = "button",
      ...props
    },
    ref
  ) {
    const effectiveStatus: ButtonStatus = status ?? (loading ? "loading" : "idle");
    const isLoading = effectiveStatus === "loading";
    const isSuccess = effectiveStatus === "success";
    const isDisabled = Boolean(disabled || isLoading);

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading}
        whileHover={
          !isDisabled && variant !== "ghost" ? { y: -1 } : undefined
        }
        whileTap={!isDisabled ? { scale: 0.982 } : undefined}
        transition={{ duration: 0.18, ease: EASE_SLEEK }}
        className={cn(
          "group relative inline-flex select-none items-center justify-center overflow-hidden rounded-full font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-60 touch-manipulation cursor-pointer",
          isSuccess && variant === "primary"
            ? "bg-emerald-600 text-white hover:bg-emerald-600"
            : VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          fullWidth && "w-full",
          className
        )}
        {...props}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isLoading ? (
            <motion.span
              key="loading"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: EASE_SLEEK }}
              className="inline-flex items-center justify-center gap-2"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span>{loadingText}</span>
            </motion.span>
          ) : isSuccess ? (
            <motion.span
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: EASE_SLEEK }}
              className="inline-flex items-center justify-center gap-1.5"
            >
              <SuccessCheckIcon />
              <span>{successText}</span>
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.16, ease: EASE_SLEEK }}
              className="inline-flex items-center justify-center gap-2"
            >
              {children}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    );
  }
);