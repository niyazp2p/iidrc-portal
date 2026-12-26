"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import { AlertBanner, Button, Skeleton } from "@/components/ui";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import { useRespondentsList } from "@/hooks/usePlatformUsers";
import { parseApiError } from "@/lib/api/errors";
import { cn, formatISTDate } from "@/lib/utils";
import type { RespondentListParams } from "@/types/platformUsers";
import type { UserStatus } from "@/types/rbac";

const PAGE_SIZE = 20;

const STATUS_FILTERS: Array<{ value: "" | UserStatus; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "LOCKED", label: "Locked" },
  { value: "PENDING", label: "Pending" },
];

export function RespondentsTab() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | UserStatus>("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const params = useMemo<RespondentListParams>(() => {
    const p: RespondentListParams = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    };
    if (debouncedSearch) p.search = debouncedSearch;
    if (statusFilter) p.status = statusFilter;
    return p;
  }, [debouncedSearch, statusFilter, page]);

  const { data, isLoading, isFetching, error, refetch } =
    useRespondentsList(params);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(debouncedSearch || statusFilter);
  const apiError = error ? parseApiError(error) : null;

  function resetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("");
    setPage(0);
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 lg:max-w-xs">
            <Search
              strokeWidth={1.6}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Loan ID, name, email, or phone…"
              className="h-9 w-full rounded-full border border-border bg-canvas pl-8.5 pr-8 text-xs text-ink placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedSearch("");
                  setPage(0);
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
              >
                <X strokeWidth={1.75} className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter borrowers by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "" | UserStatus);
              setPage(0);
            }}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value || "all"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink cursor-pointer"
            >
              <RotateCcw strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isLoading && !apiError && (
            <span className="rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium tabular-nums text-ink-muted">
              {total} total
            </span>
          )}
          <span className="text-[11px] text-ink-muted">
            Created automatically on case registration
          </span>
        </div>
      </div>

      {apiError && (
        <div className="p-5">
          <AlertBanner
            variant="error"
            title="Could not load borrowers"
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
            action={
              <button
                type="button"
                onClick={() => void refetch()}
                className="font-medium underline decoration-gold underline-offset-4 cursor-pointer"
              >
                Retry
              </button>
            }
          />
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
            <Users strokeWidth={1.5} className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            No borrower accounts found
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {hasFilters
              ? "Try clearing your search or selecting a different status."
              : "Borrower accounts appear here once cases with a Loan ID are registered."}
          </p>
          {hasFilters && (
            <div className="mt-5">
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      ) : (
        <>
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
                  <th className="px-5 py-3">Borrower</th>
                  <th className="px-4 py-3">Loan ID</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Cases</th>
                  <th className="px-4 py-3">Last sign-in</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {items.map((r) => (
                  <tr
                    key={r.user_id}
                    className="group transition-colors hover:bg-canvas/70"
                  >
                    <td className="max-w-[220px] px-5 py-3.5">
                      <p className="truncate font-semibold text-ink">
                        {r.full_name}
                      </p>
                      <p className="mt-0.5 text-[10.5px] tabular-nums text-ink-muted">
                        Added {formatISTDate(r.created_at)}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      {r.loan_id ? (
                        <span className="rounded border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                          {r.loan_id}
                        </span>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>

                    <td className="max-w-[210px] px-4 py-3.5 text-ink-muted">
                      <p className="truncate">{r.email ?? "No email"}</p>
                      {r.phone && (
                        <p className="mt-0.5 tabular-nums text-[11px]">
                          {r.phone}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <UserStatusBadge status={r.status} />
                    </td>

                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                      {r.case_count}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                      {r.last_login_at ? formatISTDate(r.last_login_at) : "Never"}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      {r.loan_id ? (
                        <Link
                          href={`/cases?search=${encodeURIComponent(r.loan_id)}`}
                          aria-label={`View cases for ${r.loan_id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-surface hover:text-gold-hover"
                        >
                          <ArrowUpRight strokeWidth={1.6} className="h-4 w-4" />
                        </Link>
                      ) : (
                        <span className="text-ink-muted/50">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-border md:hidden">
            {items.map((r) => (
              <div key={r.user_id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {r.full_name}
                    </p>
                    {r.loan_id && (
                      <p className="mt-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                        {r.loan_id}
                      </p>
                    )}
                  </div>
                  <UserStatusBadge status={r.status} />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                  <span className="truncate">
                    {[r.email, r.phone].filter(Boolean).join(" · ") ||
                      "No contact info"}
                  </span>
                  {r.loan_id && (
                    <Link
                      href={`/cases?search=${encodeURIComponent(r.loan_id)}`}
                      className="font-semibold text-gold-hover underline decoration-gold/60 underline-offset-4"
                    >
                      {r.case_count} {r.case_count === 1 ? "case" : "cases"}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/55 px-4 py-3 text-xs text-ink-muted sm:px-5">
            <span className="tabular-nums">
              Showing {page * PAGE_SIZE + 1}–
              {Math.min((page + 1) * PAGE_SIZE, total)} of {total}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink transition-colors hover:border-gold/50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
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
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink transition-colors hover:border-gold/50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight strokeWidth={1.6} className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}