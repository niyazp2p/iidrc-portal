"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Button, Skeleton } from "@/components/ui";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { useInvalidateCases, useReviewQueue } from "@/hooks/useCases";
import { casesApi } from "@/lib/api/cases";
import { parseApiError } from "@/lib/api/errors";
import { formatCurrency, formatWaitDuration } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

type QueueFilter = "all" | "SUBMITTED" | "UNDER_REVIEW";

const QUEUE_FILTERS: Array<{ id: QueueFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "SUBMITTED", label: "Submitted" },
  { id: "UNDER_REVIEW", label: "In review" },
];

const PAGE_SIZE = 20;

export function ReviewQueueClient() {
  const router = useRouter();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const canReview = hasPermission("cases:review");
  const canReadImports = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:confirm",
    "imports:batch:read:assigned"
  );
  const invalidateCases = useInvalidateCases();

  const [filter, setFilter] = useState<QueueFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [startingId, setStartingId] = useState<string | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useReviewQueue(
    { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    canReview
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageCounts = useMemo(
    () => ({
      all: items.length,
      SUBMITTED: items.filter((i) => i.status === "SUBMITTED").length,
      UNDER_REVIEW: items.filter((i) => i.status === "UNDER_REVIEW").length,
    }),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.status !== filter) return false;
      if (!q) return true;
      const hay = `${item.title} ${item.loan_id ?? ""} ${item.dispute_category}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, filter, searchQuery]);

  if (!canReview) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to review submitted cases.
        </p>
        <Link href="/cases" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to cases
          </Button>
        </Link>
      </div>
    );
  }

  const oldestItem = items[0] ?? null;

  async function handleStartReview(caseId: string) {
    setStartingId(caseId);
    try {
      await casesApi.startReview(caseId);
      invalidateCases(caseId);
      toast.success("Review started.");
      router.push(`/cases/${caseId}`);
    } catch (err) {
      toast.error(parseApiError(err).message);
      setStartingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/cases"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
            <span>Back to cases</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">
            Review queue
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Single-case submissions ordered oldest first so intake stays fair
            and on time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canReadImports && (
            <Link href="/imports">
              <Button variant="secondary" size="sm">
                <FileSpreadsheet
                  strokeWidth={1.6}
                  className="h-3.5 w-3.5 text-gold-hover"
                />
                <span>Bulk requests</span>
              </Button>
            </Link>
          )}
          <Button
            variant="secondary"
            size="sm"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw
              strokeWidth={1.6}
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-300",
                isFetching && "rotate-180 text-gold-hover"
              )}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            filter === "all" && "bg-gold-soft/25"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Awaiting decision
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {total.toLocaleString("en-IN")}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Total single cases in queue
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter("SUBMITTED")}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            filter === "SUBMITTED" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            New submissions
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {pageCounts.SUBMITTED}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            On this page · not started
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter("UNDER_REVIEW")}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            filter === "UNDER_REVIEW" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            In review
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-gold-hover">
            {pageCounts.UNDER_REVIEW}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            On this page · active review
          </p>
        </button>

        <div className="bg-surface p-4 sm:p-5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Oldest waiting
          </p>
          <p className="mt-1.5 truncate text-xl font-semibold tracking-[-0.02em] tabular-nums text-ink sm:text-2xl">
            {oldestItem
              ? formatWaitDuration(
                  oldestItem.submitted_at ?? oldestItem.created_at
                )
              : "—"}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-ink-muted">
            {oldestItem
              ? `Submitted ${formatISTDate(oldestItem.submitted_at ?? oldestItem.created_at)}`
              : "Queue is empty"}
          </p>
        </div>
      </section>

      {/* Main Queue Table Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div
            role="tablist"
            aria-label="Filter queue by status"
            className="flex items-center gap-1"
          >
            {QUEUE_FILTERS.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(t.id)}
                  className={cn(
                    "relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    active ? "text-ink" : "text-ink-muted hover:text-ink"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="review-queue-tab-pill"
                      transition={{ duration: 0.2, ease: EASE_SLEEK }}
                      className="absolute inset-0 rounded-full border border-gold/35 bg-gold-soft"
                    />
                  )}
                  <span className="relative z-10 tabular-nums">
                    {t.label} ({pageCounts[t.id]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search
              strokeWidth={1.6}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title, Loan ID, or category…"
              className="h-9 w-full rounded-full border border-border bg-canvas pl-8.5 pr-8 text-xs text-ink placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
              >
                <X strokeWidth={1.75} className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load review queue"
              message={error instanceof Error ? error.message : "Please try again."}
              action={
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-emerald-600">
              <CheckCircle2 strokeWidth={1.6} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              {items.length === 0 ? "Queue is clear" : "No matching submissions"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {items.length === 0
                ? "No submitted or in-review single cases are waiting right now."
                : "Try clearing your search or switching back to All."}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {(filter !== "all" || searchQuery) && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Clear filters
                </Button>
              )}
              <Link href="/cases">
                <Button variant="secondary" size="sm">
                  Back to cases
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div
              data-lenis-prevent
              className={cn(
                "hidden overflow-x-auto md:block transition-opacity duration-150",
                isFetching && "opacity-75"
              )}
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-5 py-3">Case</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Waiting</th>
                    <th className="px-4 py-3 text-right">Claim amount</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {filteredItems.map((item) => (
                    <tr
                      key={item.id}
                      className="group transition-colors hover:bg-canvas/70"
                    >
                      <td className="max-w-[340px] px-5 py-3.5">
                        <Link
                          href={`/cases/${item.id}`}
                          className="block min-w-0"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.loan_id && (
                              <span className="rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] font-semibold text-ink">
                                {item.loan_id}
                              </span>
                            )}
                            <span className="text-[11px] text-ink-muted">
                              {item.dispute_category}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
                            {item.title}
                          </p>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <CaseStatusBadge status={item.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-ink">
                          <Clock
                            strokeWidth={1.6}
                            className="h-3.5 w-3.5 text-gold-hover"
                          />
                          {formatWaitDuration(
                            item.submitted_at ?? item.created_at
                          )}
                        </span>
                        <p className="mt-0.5 text-[10.5px] tabular-nums text-ink-muted">
                          {formatISTDate(item.submitted_at ?? item.created_at)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                        {formatCurrency(item.claim_amount, item.currency)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        {item.status === "SUBMITTED" ? (
                          <Button
                            size="sm"
                            loading={startingId === item.id}
                            loadingText="Starting…"
                            onClick={() => void handleStartReview(item.id)}
                          >
                            <span>Start review</span>
                            <ArrowRight
                              strokeWidth={1.65}
                              className="h-3.5 w-3.5"
                            />
                          </Button>
                        ) : (
                          <Link href={`/cases/${item.id}`}>
                            <Button variant="secondary" size="sm">
                              <span>Continue review</span>
                              <ArrowRight
                                strokeWidth={1.65}
                                className="h-3.5 w-3.5"
                              />
                            </Button>
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-border md:hidden">
              {filteredItems.map((item) => (
                <div key={item.id} className="space-y-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.loan_id && (
                          <span className="font-mono text-[10.5px] font-semibold text-ink">
                            {item.loan_id}
                          </span>
                        )}
                        <span className="text-[11px] text-ink-muted">
                          {item.dispute_category}
                        </span>
                      </div>
                      <Link
                        href={`/cases/${item.id}`}
                        className="mt-0.5 block truncate text-sm font-semibold text-ink"
                      >
                        {item.title}
                      </Link>
                    </div>
                    <CaseStatusBadge status={item.status} />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-ink-muted">
                    <span className="font-semibold text-ink">
                      {formatCurrency(item.claim_amount, item.currency)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock strokeWidth={1.6} className="h-3 w-3 text-gold" />
                      {formatWaitDuration(item.submitted_at ?? item.created_at)}
                    </span>
                  </div>

                  {item.status === "SUBMITTED" ? (
                    <Button
                      size="sm"
                      className="w-full"
                      loading={startingId === item.id}
                      loadingText="Starting…"
                      onClick={() => void handleStartReview(item.id)}
                    >
                      <span>Start review</span>
                      <ArrowRight strokeWidth={1.65} className="h-3.5 w-3.5" />
                    </Button>
                  ) : (
                    <Link href={`/cases/${item.id}`} className="block">
                      <Button variant="secondary" size="sm" className="w-full">
                        <span>Continue review</span>
                        <ArrowRight strokeWidth={1.65} className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/55 px-5 py-3 text-xs text-ink-muted">
            <span className="tabular-nums">
              Showing {page * PAGE_SIZE + 1}–
              {Math.min((page + 1) * PAGE_SIZE, total)} of {total}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
              >
                <ChevronLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="px-2 tabular-nums">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight strokeWidth={1.6} className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}