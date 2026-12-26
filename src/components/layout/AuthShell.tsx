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
  md: "max-w-[436px]",
  lg: "max-w-[490px]",
  xl: "max-w-[576px]",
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
      <header className="border-b border-border/80 bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-2.5 rounded-full pr-2 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-gold" aria-hidden="true" />
            <span className="text-[16px] font-semibold tracking-[-0.02em] text-ink">
              IIDRC
            </span>
            <span className="rounded-md border border-gold/35 bg-gold-soft px-1.5 py-[1px] text-[9.5px] font-semibold tracking-[0.08em] text-gold-hover">
              ODR
            </span>
          </Link>

          {headerAction ? (
            headerAction
          ) : backHref ? (
            <Link
              href={backHref}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:border-ink/25 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
            >
              <ArrowLeft strokeWidth={1.65} className="h-3.5 w-3.5" />
              <span>{backLabel}</span>
            </Link>
          ) : (
            <span className="h-10" aria-hidden="true" />
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_SLEEK }}
          className={cn(
            "w-full rounded-[24px] border border-border bg-surface shadow-soft ring-1 ring-ink/[0.03]",
            size === "xl" ? "p-6 sm:p-8" : "p-6 sm:p-8",
            widthClass
          )}
        >
          <div className={cn(size === "xl" ? "mb-5" : "mb-6")}>
            <h1 className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[25px]">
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

      <footer className="border-t border-border/70 px-4 py-4 text-center text-xs text-ink-muted sm:px-6">
        © 2026 IIDRC · Institutional &amp; Industrial Dispute Resolution Centre
      </footer>
    </div>
  );
}