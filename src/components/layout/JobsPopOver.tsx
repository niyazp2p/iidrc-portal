"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, RefreshCw } from "lucide-react";
import { Badge, Skeleton } from "@/components/ui";
import { useRecentJobs } from "@/hooks/useJobStatus";
import { EASE_SLEEK } from "@/lib/motion";
import {
  formatJobType,
  JOB_STATUS_BADGE,
  JOB_VIEW_PERMISSIONS,
} from "@/lib/navigation";
import { useAuthStore } from "@/stores/authStore";
import { isJobActive } from "@/types/jobs";

export function JobsPopover() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const canViewJobs = useAuthStore((s) =>
    s.hasAnyPermission(...JOB_VIEW_PERMISSIONS)
  );

  const { data, isLoading, isFetching, refetch, error } = useRecentJobs({
    enabled: canViewJobs,
    params: { limit: 8, offset: 0 },
  });

  useEffect(() => {
    if (!open) return;

    function onMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!canViewJobs) return null;

  const items = data?.items ?? [];
  const activeCount = items.filter((job) => isJobActive(job.status)).length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Background activity"
        aria-expanded={open}
        className="group inline-flex h-9 items-center gap-2 rounded-full border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-gold/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 cursor-pointer"
      >
        <Activity
          strokeWidth={1.5}
          className={`h-3.5 w-3.5 transition-colors ${
            activeCount > 0
              ? "text-gold-hover"
              : "text-ink-muted group-hover:text-ink"
          }`}
        />
        <span className="hidden md:inline">Activity</span>
        {activeCount > 0 && (
          <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-semibold tabular-nums text-white">
            {activeCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE_SLEEK }}
            className="absolute right-0 z-50 mt-2 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:w-[360px]"
          >
            <div className="flex items-center justify-between border-b border-border bg-canvas/70 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-ink">
                  Background activity
                </p>
                <p className="text-[11px] text-ink-muted">
                  {activeCount > 0
                    ? `${activeCount} task${activeCount === 1 ? "" : "s"} in progress`
                    : "All caught up"}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => void refetch()}
                aria-label="Refresh activity"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
              >
                <RefreshCw
                  strokeWidth={1.5}
                  className={`h-3.5 w-3.5 transition-transform duration-300 ${
                    isFetching ? "rotate-180 text-gold-hover" : ""
                  }`}
                />
              </motion.button>
            </div>

            <div className="max-h-[340px] divide-y divide-border/80 overflow-y-auto">
              {isLoading ? (
                <div className="space-y-3 p-4">
                  <Skeleton className="h-12 w-full rounded-xl" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              ) : error ? (
                <div className="p-5 text-center text-xs text-ink-muted">
                  Could not load recent activity right now.
                </div>
              ) : items.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-xs font-medium text-ink">
                    No recent background tasks
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    Bulk imports, notices, and exports will appear here.
                  </p>
                </div>
              ) : (
                items.map((job) => {
                  const statusMeta = JOB_STATUS_BADGE[job.status] ?? {
                    label: job.status,
                    variant: "neutral" as const,
                  };
                  const active = isJobActive(job.status);

                  return (
                    <div
                      key={job.id}
                      className="px-4 py-3 text-xs transition-colors hover:bg-canvas/50"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {formatJobType(job.job_type)}
                          </p>
                          <p className="mt-0.5 text-[10px] text-ink-muted">
                            {job.finished_at_ist ||
                              job.started_at_ist ||
                              job.created_at_ist}
                          </p>
                        </div>
                        <Badge variant={statusMeta.variant} size="sm" dot>
                          {statusMeta.label}
                        </Badge>
                      </div>

                      {(active || job.total_count > 0) && (
                        <div className="mt-2.5">
                          <div className="flex items-center justify-between text-[10px] tabular-nums text-ink-muted">
                            <span>
                              {job.total_count > 0
                                ? `${job.processed_count} / ${job.total_count}`
                                : "In queue"}
                            </span>
                            <span>{job.progress_pct}%</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border/80">
                            <motion.div
                              initial={false}
                              animate={{ width: `${job.progress_pct}%` }}
                              transition={{ duration: 0.35, ease: EASE_SLEEK }}
                              className={`h-full rounded-full ${
                                job.status === "FAILED"
                                  ? "bg-red-500"
                                  : job.status === "PARTIAL"
                                    ? "bg-amber-500"
                                    : job.status === "COMPLETED"
                                      ? "bg-emerald-500"
                                      : "bg-gold"
                              }`}
                            />
                          </div>
                        </div>
                      )}

                      {job.status === "FAILED" && job.last_error && (
                        <p className="mt-2 line-clamp-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-[10px] text-red-700">
                          {job.last_error}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}