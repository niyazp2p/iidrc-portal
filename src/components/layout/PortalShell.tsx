"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { EASE_SLEEK } from "@/lib/motion";
import { AccountMenu } from "./AccountMenu";

export interface PortalShellProps {
  homeHref: string;
  portalLabel: string;
  children: ReactNode;
}

export function PortalShell({
  homeHref,
  portalLabel,
  children,
}: PortalShellProps) {
  return (
    <div className="flex min-h-[100svh] flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href={homeHref}
            className="inline-flex min-w-0 items-center gap-2.5"
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
              IIDRC
            </span>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <span className="truncate text-xs font-medium text-ink-muted">
              {portalLabel}
            </span>
          </Link>

          <AccountMenu />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: EASE_SLEEK }}
        >
          {children}
        </motion.div>
      </main>

      <footer className="border-t border-border/70 px-4 py-5 text-center text-xs text-ink-muted/80 sm:px-6">
        © 2026 IIDRC · Private &amp; encrypted proceedings
      </footer>
    </div>
  );
}