"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "xl";
  backHref?: string | null;
  backLabel?: string;
  headerAction?: ReactNode;
}

const MAX_WIDTH_MAP = {
  md: "max-w-[430px]",
  lg: "max-w-[480px]",
  xl: "max-w-[560px]",
} as const;

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  size = "md",
  backHref = "/",
  backLabel = "Back",
  headerAction,
}: AuthShellProps) {
  const widthClass = MAX_WIDTH_MAP[size];

  return (
    <div className="flex min-h-[100svh] flex-col bg-canvas text-ink">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 sm:py-5">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full pr-2 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
        >
          <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
            IIDRC
          </span>
        </Link>

        {headerAction ? (
          headerAction
        ) : backHref ? (
          <Link
            href={backHref}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{backLabel}</span>
          </Link>
        ) : (
          <span className="h-10" aria-hidden="true" />
        )}
      </header>

      <main className="mx-auto flex w-full flex-1 flex-col items-center justify-center px-4 py-3 sm:px-6 sm:py-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: EASE_SLEEK }}
          className={cn(
            "w-full rounded-[24px] border border-border bg-surface shadow-soft",
            size === "xl" ? "p-5 sm:p-7" : "p-5 sm:p-8",
            widthClass
          )}
        >
          <div className={cn(size === "xl" ? "mb-5" : "mb-6")}>
            <h1 className="text-[22px] font-medium leading-[1.2] tracking-[-0.025em] text-ink sm:text-[24px]">
              {title}
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-[1.5] text-ink-muted">
              {subtitle}
            </p>
          </div>

          {children}
        </motion.div>

        {footer && (
          <div
            className={cn(
              "mt-4 w-full text-center text-[13px] text-ink-muted",
              widthClass
            )}
          >
            {footer}
          </div>
        )}
      </main>

      <footer className="px-4 py-4 text-center text-xs text-ink-muted/80 sm:px-6">
        © 2026 IIDRC
      </footer>
    </div>
  );
}