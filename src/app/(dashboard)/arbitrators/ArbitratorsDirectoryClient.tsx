"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import { AlertBanner, Badge, Button, Checkbox, Skeleton } from "@/components/ui";
import { ArbitratorAssignmentsDrawer } from "@/components/arbitrators/ArbitratorAssignmentsDrawer";
import { ArbitratorFormDrawer } from "@/components/platform-users/ArbitratorFormDrawer";
import { useArbitratorWorkload } from "@/hooks/useArbitrators";
import { useInvalidatePlatformUsers } from "@/hooks/usePlatformUsers";
import {
  ARBITRATOR_EXPERTISE_PRESETS,
  EMPANELMENT_STATUS_META,
  EMPANELMENT_STATUS_OPTIONS,
} from "@/lib/platformUsers";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { ArbitratorWorkloadItem } from "@/types/arbitrators";
import type { EmpanelmentStatus } from "@/types/platformUsers";

const PAGE_SIZE = 20;

export function ArbitratorsDirectoryClient() {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canManage = hasPermission("users:arbitrators:manage");
  const { invalidateArbitrators } = useInvalidatePlatformUsers();

  const [search, setSearch] = useState("");
  const [expertiseTag, setExpertiseTag] = useState("");
  const [statusFilter, setStatusFilter] = useState<EmpanelmentStatus | "">("");
  const [overloadedOnly, setOverloadedOnly] = useState(false);
  const [page, setPage] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedForAssignments, setSelectedForAssignments] =
    useState<ArbitratorWorkloadItem | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useArbitratorWorkload({
    search: search.trim() || undefined,
    expertise_tag: expertiseTag || undefined,
    empanelment_status: statusFilter || undefined,
    overloaded_only: overloadedOnly || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const summary = data?.summary;

  const hasFilters = Boolean(
    search.trim() || expertiseTag || statusFilter || overloadedOnly
  );

  function resetFilters() {
    setSearch("");
    setExpertiseTag("");
    setStatusFilter("");
    setOverloadedOnly(false);
    setPage(0);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
            Arbitrator Tracker
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Monitor empanelled arbitrators, active case loads, Section 12(1) disclosures, and assignment breakdowns.
          </p>
        </div>
        {canManage && (
          <Button size="md" onClick={() => setCreateOpen(true)}>
            <Plus strokeWidth={1.7} className="h-4 w-4" />
            <span>Empanel arbitrator</span>
          </Button>
        )}
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Total Empanelled
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {summary?.total_empanelled ?? total}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Active on Panel
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {summary?.active_on_panel ?? 0}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Pending Sec. 12(1)
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-gold-hover">
            {summary?.pending_declarations ?? 0}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Avg. Utilization
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {summary?.avg_utilization_pct ?? 0}%
          </p>
        </div>
      </section>

      {/* Directory & Workload Table */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by empanelment status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as EmpanelmentStatus | "");
                setPage(0);
              }}
              className="h-9 rounded-full border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold"
            >
              <option value="">All statuses</option>
              {EMPANELMENT_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by expertise"
              value={expertiseTag}
              onChange={(e) => {
                setExpertiseTag(e.target.value);
                setPage(0);
              }}
              className="h-9 rounded-full border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold"
            >
              <option value="">All expertise</option>
              {ARBITRATOR_EXPERTISE_PRESETS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>

            <Checkbox
              checked={overloadedOnly}
              onChange={(e) => {
                setOverloadedOnly(e.target.checked);
                setPage(0);
              }}
              label="High load (≥80%)"
            />

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-ink-muted hover:bg-canvas hover:text-ink cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="relative w-full lg:w-64">
            <Search
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Name, IIDRC-ARB-###, or Bar No."
              className="h-9 w-full rounded-full border border-border bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted/60 outline-none focus:border-gold focus:bg-surface"
            />
          </div>
        </div>

        {error && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load arbitrator workload"
              message={error instanceof Error ? error.message : "Please try again."}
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
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center text-xs text-ink-muted">
            No arbitrators match the current filters.
          </div>
        ) : (
          <>
            <div
              className={cn(
                "overflow-x-auto transition-opacity",
                isFetching && "opacity-75"
              )}
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-5 py-3">Arbitrator</th>
                    <th className="px-4 py-3">Expertise &amp; City</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Capacity</th>
                    <th className="px-4 py-3">Breakdown</th>
                    <th className="px-4 py-3">Last Activity</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {items.map((arb) => {
                    const statusMeta = EMPANELMENT_STATUS_META[arb.empanelment_status];
                    const pct = Math.min(100, Math.max(0, arb.utilization_pct));

                    return (
                      <tr key={arb.user_id} className="group hover:bg-canvas/70">
                        <td className="px-5 py-3.5 align-top">
                          <Link
                            href={`/arbitrators/${arb.user_id}`}
                            className="block"
                          >
                            <span className="font-mono text-[11px] font-semibold text-ink">
                              {arb.staff_code ?? "ARB"}
                            </span>
                            <p className="mt-0.5 font-medium text-ink group-hover:text-gold-hover">
                              {arb.full_name}
                            </p>
                            {arb.bar_council_no && (
                              <p className="text-[10.5px] text-ink-muted">
                                Bar: {arb.bar_council_no}
                              </p>
                            )}
                          </Link>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="flex flex-wrap gap-1">
                            {(arb.expertise_tags ?? []).slice(0, 2).map((tag) => (
                              <Badge key={tag} variant="neutral" size="sm">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                          <p className="mt-1 text-[10.5px] text-ink-muted">
                            {[arb.city, arb.state].filter(Boolean).join(", ") || "—"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={statusMeta.variant} size="sm" dot>
                              {statusMeta.label}
                            </Badge>
                            {arb.pending_declarations_count > 0 && (
                              <span className="text-[10.5px] font-medium text-gold-hover">
                                {arb.pending_declarations_count} Sec. 12(1) pending
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="w-28 space-y-1">
                            <div className="flex justify-between font-mono text-[11px] tabular-nums text-ink">
                              <span>
                                {arb.active_load} / {arb.max_active_cases}
                              </span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  pct >= 80 ? "bg-amber-500" : "bg-gold"
                                )}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top tabular-nums text-[11px] text-ink-muted">
                          <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
                            <span>Inv: {arb.invited_count}</span>
                            <span>Acc: {arb.accepted_count}</span>
                            <span>Dec: {arb.declined_count}</span>
                            <span>Rec: {arb.recused_count}</span>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 align-top tabular-nums text-ink-muted">
                          {formatISTDate(arb.last_activity_at)}
                        </td>

                        <td className="px-5 py-3.5 align-top text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setSelectedForAssignments(arb)}
                            >
                              <ListChecks className="h-3.5 w-3.5" />
                              <span>Cases</span>
                            </Button>
                            <Link
                              href={`/arbitrators/${arb.user_id}`}
                              aria-label={`Open ${arb.full_name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted hover:border-border hover:bg-surface hover:text-gold-hover"
                            >
                              <ArrowUpRight className="h-4 w-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/50 px-4 py-3 text-xs text-ink-muted sm:px-5">
              <span className="tabular-nums">
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:border-gold/50 disabled:opacity-45 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-2 tabular-nums">
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:border-gold/50 disabled:opacity-45 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <ArbitratorFormDrawer
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSaved={() => {
          invalidateArbitrators();
          void refetch();
        }}
      />

      <ArbitratorAssignmentsDrawer
        open={selectedForAssignments !== null}
        arbitrator={selectedForAssignments}
        onClose={() => setSelectedForAssignments(null)}
      />
    </div>
  );
}