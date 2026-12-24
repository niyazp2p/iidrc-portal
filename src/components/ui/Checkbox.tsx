"use client";

import {
  forwardRef,
  useId,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
} from "react";
import { motion } from "motion/react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
  description?: string;
  indeterminate?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    {
      className,
      label,
      description,
      checked,
      defaultChecked,
      indeterminate = false,
      disabled,
      onChange,
      id,
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const [internalChecked, setInternalChecked] = useState(
      Boolean(defaultChecked)
    );

    const isControlled = checked !== undefined;
    const isChecked = isControlled ? Boolean(checked) : internalChecked;
    const active = isChecked || indeterminate;

    function handleChange(e: ChangeEvent<HTMLInputElement>) {
      if (!isControlled) {
        setInternalChecked(e.target.checked);
      }
      onChange?.(e);
    }

    return (
      <label
        htmlFor={inputId}
        className={cn(
          "inline-flex items-start gap-2.5 select-none",
          disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer",
          className
        )}
      >
        <span className="relative mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center">
          <input
            ref={ref}
            id={inputId}
            type="checkbox"
            checked={checked}
            defaultChecked={defaultChecked}
            disabled={disabled}
            onChange={handleChange}
            className="peer sr-only"
            {...props}
          />
          <motion.span
            whileTap={!disabled ? { scale: 0.88 } : undefined}
            transition={{ duration: 0.14, ease: EASE_SLEEK }}
            className={cn(
              "flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-gold/40 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface",
              active
                ? "border-gold bg-gold text-white"
                : "border-border bg-canvas hover:border-gold/60"
            )}
          >
            <svg
              viewBox="0 0 14 14"
              fill="none"
              className="h-3 w-3"
              aria-hidden="true"
            >
              {indeterminate ? (
                <motion.path
                  key="dash"
                  d="M3 7H11"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.18, ease: EASE_SLEEK }}
                />
              ) : (
                <motion.path
                  key="check"
                  d="M2.75 7.25L5.75 10.25L11.25 4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={false}
                  animate={{
                    pathLength: isChecked ? 1 : 0,
                    opacity: isChecked ? 1 : 0,
                  }}
                  transition={{ duration: 0.2, ease: EASE_SLEEK }}
                />
              )}
            </svg>
          </motion.span>
        </span>

        {(label || description) && (
          <span className="leading-snug">
            {label && (
              <span className="block text-xs font-medium text-ink">
                {label}
              </span>
            )}
            {description && (
              <span className="mt-0.5 block text-[11px] text-ink-muted">
                {description}
              </span>
            )}
          </span>
        )}
      </label>
    );
  }
);