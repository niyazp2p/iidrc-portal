"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, KeyRound, ShieldCheck, Scale, Clock } from "lucide-react";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function HomePage() {
  return (
    <div className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-canvas text-ink">
      {/* Subtle warm top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-gold-soft/80 via-gold-soft/20 to-transparent"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-gold" />
          <span className="text-lg font-semibold tracking-tight text-ink">
            IIDRC
          </span>
        </Link>

        <Link
          href="/login"
          className="text-sm font-medium text-ink-muted transition-colors hover:text-ink"
        >
          Sign in
        </Link>
      </header>

      {/* Center Gateway */}
      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-12 text-center sm:px-10">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="text-xs font-medium uppercase tracking-[0.2em] text-gold"
        >
          Online Dispute Resolution
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.06, ease: EASE }}
          className="mt-4 text-[length:var(--text-display)] font-medium leading-[1.06] tracking-[-0.03em] text-ink"
        >
          Welcome to your
          <span className="block text-ink/75">IIDRC workspace.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.14, ease: EASE }}
          className="mt-5 max-w-lg text-base leading-relaxed text-ink-muted sm:text-lg"
        >
          Manage your cases, review documents, and join hearings online 
          without the paperwork or confusion.
        </motion.p>

        {/* Primary Actions */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.22, ease: EASE }}
          className="mt-9 flex w-full flex-col items-center justify-center gap-3.5 sm:w-auto sm:flex-row"
        >
          <Link
            href="/login"
            className="group inline-flex h-12 w-full max-w-[240px] items-center justify-center gap-2 rounded-full bg-gold px-7 text-sm font-medium text-white shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:bg-gold-hover active:translate-y-0 active:scale-[0.98] sm:w-auto"
          >
            <span>Sign in to account</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>

          <Link
            href="/register"
            className="inline-flex h-12 w-full max-w-[240px] items-center justify-center rounded-full border border-border bg-surface px-7 text-sm font-medium text-ink shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/50 hover:bg-gold-soft/50 active:translate-y-0 active:scale-[0.98] sm:w-auto"
          >
            Create an account
          </Link>
        </motion.div>

        {/* Borrower Quick Entry */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.34, ease: EASE }}
          className="mt-8"
        >
          <Link
            href="/borrower-login"
            className="group inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink sm:text-sm"
          >
            <KeyRound className="h-3.5 w-3.5 text-gold" />
            <span>Received a notice?</span>
            <span className="text-ink underline decoration-gold/60 underline-offset-4 group-hover:decoration-gold">
              Continue with your Loan ID
            </span>
          </Link>
        </motion.div>

        {/* Quiet Trust Strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.42, ease: EASE }}
          className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-border/80 pt-7 text-xs text-ink-muted"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-gold" />
            Private &amp; secure records
          </span>
          <span className="inline-flex items-center gap-2">
            <Scale className="h-3.5 w-3.5 text-gold" />
            Independent neutrals
          </span>
          <span className="inline-flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-gold" />
            100% online hearings
          </span>
        </motion.div>
      </main>

      {/* Minimal Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-6 py-6 text-center text-xs text-ink-muted sm:flex-row sm:px-10">
        <p>© 2026 IIDRC · Institutional &amp; Industrial Dispute Resolution Centre</p>
        <p>New Delhi, India</p>
      </footer>
    </div>
  );
}