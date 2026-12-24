"use client";

import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Eye, EyeOff } from "lucide-react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string | null;
  valid?: boolean;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
  showPasswordToggle?: boolean;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    className,
    containerClassName,
    label,
    hint,
    error,
    valid = false,
    leftIcon,
    rightSlot,
    showPasswordToggle,
    type = "text",
    id,
    disabled,
    required,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const [revealed, setRevealed] = useState(false);
  const isPasswordField =
    showPasswordToggle ?? type === "password";
  const resolvedType =
    isPasswordField && revealed ? "text" : type;

  const hasRightAdornment = Boolean(
    isPasswordField || rightSlot || (valid && !error)
  );

  return (
    <div className={cn("w-full", containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 flex items-center justify-between text-xs font-medium text-ink"
        >
          <span>
            {label}
            {required && (
              <span className="ml-0.5 text-gold" aria-hidden="true">
                *
              </span>
            )}
          </span>
        </label>
      )}

      <motion.div
        animate={error ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
        transition={{ duration: 0.3, ease: EASE_SLEEK }}
        className="relative flex items-center"
      >
        {leftIcon && (
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute left-3.5 flex items-center justify-center transition-colors",
              error ? "text-red-500" : "text-ink-muted/70"
            )}
          >
            {leftIcon}
          </span>
        )}

        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? errorId : hint ? hintId : undefined
          }
          className={cn(
            "h-11 w-full rounded-xl border bg-canvas text-sm text-ink placeholder:text-ink-muted/55 outline-none transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60",
            leftIcon ? "pl-10" : "pl-3.5",
            hasRightAdornment ? "pr-11" : "pr-3.5",
            error
              ? "border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-3 focus:ring-red-500/12"
              : "border-border hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15",
            className
          )}
          {...props}
        />

        {hasRightAdornment && (
          <div className="absolute right-2.5 flex items-center gap-1">
            {valid && !error && !isPasswordField && !rightSlot && (
              <motion.span
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.2, ease: EASE_SLEEK }}
                className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"
                aria-hidden="true"
              >
                <Check className="h-3 w-3" />
              </motion.span>
            )}

            {rightSlot}

            {isPasswordField && (
              <button
                type="button"
                onClick={() => setRevealed((prev) => !prev)}
                aria-label={revealed ? "Hide password" : "Show password"}
                aria-pressed={revealed}
                tabIndex={0}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted/75 transition-colors hover:bg-border/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 cursor-pointer"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {revealed ? (
                    <motion.span
                      key="eye-off"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ duration: 0.14 }}
                    >
                      <EyeOff className="h-4 w-4" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="eye"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ duration: 0.14 }}
                    >
                      <Eye className="h-4 w-4" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            )}
          </div>
        )}
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        {error ? (
          <motion.p
            key={`err-${error}`}
            id={errorId}
            role="alert"
            initial={{ opacity: 0, y: -4, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -3, height: 0 }}
            transition={{ duration: 0.2, ease: EASE_SLEEK }}
            className="overflow-hidden pt-1.5 text-[11px] font-medium text-red-600"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p
            key={`hint-${hint}`}
            id={hintId}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="pt-1.5 text-[11px] text-ink-muted"
          >
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
});