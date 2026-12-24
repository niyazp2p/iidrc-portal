"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative overflow-hidden rounded-lg bg-[#efece6]", className)}
    >
      <motion.div
        className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/65 to-transparent"
        animate={{ x: ["-100%", "200%"] }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "linear",
        }}
      />
    </div>
  );
}

function DarkSkeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-lg bg-white/[0.06]",
        className
      )}
    >
      <motion.div
        className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.08] to-transparent"
        animate={{ x: ["-100%", "200%"] }}
        transition={{
          duration: 1.6,
          repeat: Infinity,
          ease: "linear",
        }}
      />
    </div>
  );
}

export function CardSkeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("bg-surface p-6", className)}
    >
      <Skeleton className="h-3 w-20 rounded-full" />
      <Skeleton className="mt-3 h-6 w-32" />
      <Skeleton className="mt-2.5 h-3 w-44 max-w-full" />
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading your workspace"
      className="flex min-h-[100svh] bg-canvas"
    >
      {/* Carbon Black sidebar rail placeholder */}
      <aside className="hidden w-[256px] shrink-0 flex-col border-r border-white/[0.08] bg-[#111214] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-5">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-gold" />
            <DarkSkeleton className="h-4 w-16" />
          </div>
          <DarkSkeleton className="h-7 w-7 rounded-md" />
        </div>

        <div className="space-y-6 px-3 py-5">
          <div className="space-y-1.5">
            <DarkSkeleton className="mx-3 mb-2 h-2.5 w-16" />
            {Array.from({ length: 4 }).map((_, i) => (
              <DarkSkeleton key={i} className="h-9 w-full rounded-lg" />
            ))}
          </div>
          <div className="space-y-1.5">
            <DarkSkeleton className="mx-3 mb-2 h-2.5 w-20" />
            {Array.from({ length: 3 }).map((_, i) => (
              <DarkSkeleton key={i} className="h-9 w-full rounded-lg" />
            ))}
          </div>
        </div>
      </aside>

      {/* Main content placeholder */}
      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
          <Skeleton className="h-4 w-32" />
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-9 w-28 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-52" />
              <Skeleton className="h-3.5 w-72 max-w-full" />
            </div>
            <Skeleton className="h-6 w-28 rounded-full" />
          </div>

          <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>

          <Skeleton className="h-64 w-full rounded-2xl border border-border" />
        </main>
      </div>
    </div>
  );
}