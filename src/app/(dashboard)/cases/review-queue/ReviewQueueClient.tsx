"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Button, Skeleton } from "@/components/ui";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { useInvalidateCases, useReviewQueue } from "@/hooks/useCases";
import { casesApi } from "@/lib/api/cases";
import { parseApiError } from "@/lib/api/errors";
import { formatCurrency, formatWaitDuration } from "@/lib/cases";
import { useAuthStore } from "@/stores/authStore";

const PAGE_SIZE = 20;

export function ReviewQueueClient() {
  const router = useRouter();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canReview = hasPermission("cases:review");
  const invalidateCases = useInvalidateCases();

  const [page, setPage] = useState(0);
  const [startingId, setStartingId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useReviewQueue(
    { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    canReview
  );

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

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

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
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/cases"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>Back to cases</span>
          </Link>
          <h2 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[26px]">
            Review queue
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Oldest submissions appear first so intake stays fair and on time.
          </p>
        </div>

        <span className="text-xs font-medium tabular-nums text-ink-muted">
          {total} awaiting decision
        </span>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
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
                  className="font-medium underline cursor-pointer"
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
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-ink">Queue is clear</p>
            <p className="mt-1 text-xs text-ink-muted">
              No submitted or in-review cases are waiting right now.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/80">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors hover:bg-canvas/65 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CaseStatusBadge status={item.status} />
                    <span className="text-[11px] text-ink-muted">
                      {item.dispute_category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-ink-muted">
                      <Clock strokeWidth={1.5} className="h-3 w-3 text-gold" />
                      {formatWaitDuration(item.submitted_at ?? item.created_at)}
                    </span>
                  </div>

                  <Link
                    href={`/cases/${item.id}`}
                    className="mt-1.5 block truncate text-sm font-medium text-ink transition-colors hover:text-gold-hover"
                  >
                    {item.title}
                  </Link>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-ink-muted">
                    <span>{formatCurrency(item.claim_amount, item.currency)}</span>
                    {item.loan_id && (
                      <span className="font-mono text-[11px]">
                        Loan: {item.loan_id}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.status === "SUBMITTED" ? (
                    <Button
                      size="sm"
                      loading={startingId === item.id}
                      loadingText="Starting..."
                      onClick={() => void handleStartReview(item.id)}
                    >
                      <span>Start review</span>
                      <ArrowRight strokeWidth={1.6} className="h-3.5 w-3.5" />
                    </Button>
                  ) : (
                    <Link href={`/cases/${item.id}`}>
                      <Button variant="secondary" size="sm">
                        <span>Continue review</span>
                        <ArrowRight strokeWidth={1.6} className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border bg-canvas/50 px-5 py-3 text-xs text-ink-muted">
            <span className="tabular-nums">
              Page {page + 1} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-ink disabled:opacity-45 cursor-pointer"
              >
                <ChevronLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-ink disabled:opacity-45 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight strokeWidth={1.5} className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}