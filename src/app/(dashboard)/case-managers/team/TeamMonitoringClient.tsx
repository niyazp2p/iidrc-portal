"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { CapacityBar } from "@/components/case-managers/CapacityBar";
import { CaseManagerFormDrawer } from "@/components/case-managers/CaseManagerFormDrawer";
import { useTeamMonitoring } from "@/hooks/useCaseManagers";
import { parseApiError } from "@/lib/api/errors";
import { EASE_SLEEK } from "@/lib/motion";
import { getInitials } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

type TeamFilter = "all" | "available" | "unavailable" | "high_load";
type SortOrder = "highest" | "lowest";

const TEAM_FILTERS: Array<{ id: TeamFilter; label: string }> = [
  { id: "all", label: "All active" },
  { id: "available", label: "Available" },
  { id: "unavailable", label: "Unavailable" },
  { id: "high_load", label: "80%+ load" },
];

const UNASSIGNED_CASES_HREF = "/cases?tab=active&unassigned=1";

export function TeamMonitoringClient() {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const canMonitor = hasPermission("staff:cm:monitor");
  const canRead = hasPermission("staff:cm:read");
  const canCreate = hasPermission("staff:cm:create");
  const canReadAllCases = hasPermission("cases:read:all");
  const canReadImports = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:confirm"
  );

  const [filter, setFilter] = useState<TeamFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("highest");
  const [searchQuery, setSearchQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isFetching, error, refetch } =
    useTeamMonitoring(canMonitor);

  const filterCounts = useMemo(() => {
    const list = data?.managers ?? [];
    return {
      all: list.length,
      available: list.filter((m) => m.is_available_for_assignment).length,
      unavailable: list.filter((m) => !m.is_available_for_assignment).length,
      high_load: list.filter((m) => m.utilization_pct >= 80).length,
    };
  }, [data]);

  const filteredManagers = useMemo(() => {
    let list = [...(data?.managers ?? [])];
    if (filter === "available") {
      list = list.filter((m) => m.is_available_for_assignment);
    } else if (filter === "unavailable") {
      list = list.filter((m) => !m.is_available_for_assignment);
    } else if (filter === "high_load") {
      list = list.filter((m) => m.utilization_pct >= 80);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => {
        const hay = `${m.full_name} ${m.staff_code ?? ""} ${m.department ?? ""} ${m.designation ?? ""} ${m.email ?? ""}`.toLowerCase();
        return hay.includes(q);
      });
    }

    list.sort((a, b) =>
      sortOrder === "highest"
        ? b.utilization_pct - a.utilization_pct
        : a.utilization_pct - b.utilization_pct
    );
    return list;
  }, [data, filter, searchQuery, sortOrder]);

  const teamTotals = useMemo(() => {
    const list = data?.managers ?? [];
    const activeCases = list.reduce((sum, m) => sum + m.total_active, 0);
    const totalCap = list.reduce(
      (sum, m) => sum + (m.max_active_cases > 0 ? m.max_active_cases : 50),
      0
    );
    const pct =
      totalCap > 0 ? Math.round((activeCases / totalCap) * 1000) / 10 : 0;
    return { activeCases, totalCap, pct };
  }, [data]);

  if (!canMonitor) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to view team workload monitoring.
        </p>
        <Link href="/dashboard" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to overview
          </Button>
        </Link>
      </div>
    );
  }

  const apiError = error ? parseApiError(error) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          {canRead && (
            <Link
              href="/case-managers"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
            >
              <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>Back to case managers</span>
            </Link>
          )}
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">
            Team workload
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Live active caseload across coordinators. Sort by lowest load to
            pick who has the most open capacity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canReadImports && (
            <Link href="/imports">
              <Button variant="secondary" size="sm">
                <FolderKanban strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
                <span>Bulk imports</span>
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
          {canCreate && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus strokeWidth={1.75} className="h-3.5 w-3.5" />
              <span>Add Case Manager</span>
            </Button>
          )}
        </div>
      </section>

      {apiError && (
        <AlertBanner
          variant="error"
          title="Could not load workload data"
          message={apiError.message}
          requestId={apiError.status >= 500 ? apiError.requestId : null}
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
      )}

      {/* Interactive Hairline KPI Strip */}
      {isLoading ? (
        <Skeleton className="h-28 w-full rounded-2xl border border-border" />
      ) : (
        data && (
          <section className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:grid-cols-2 sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "bg-surface p-5 text-left transition-colors hover:bg-canvas/70 sm:p-6 cursor-pointer",
                filter === "all" && "bg-gold-soft/25"
              )}
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Active managers
              </p>
              <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {data.total_managers}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Currently enabled accounts
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFilter("available")}
              className={cn(
                "bg-surface p-5 text-left transition-colors hover:bg-canvas/70 sm:p-6 cursor-pointer",
                filter === "available" && "bg-gold-soft/35"
              )}
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Available now
              </p>
              <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-emerald-700">
                {data.available_managers}
              </p>
              <p className="mt-1 text-xs tabular-nums text-ink-muted">
                of {data.total_managers} open for assignment
              </p>
            </button>

            <div className="bg-surface p-5 sm:p-6">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Unassigned cases
              </p>
              <p
                className={cn(
                  "mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
                  data.unassigned_registered_cases > 0
                    ? "text-amber-700"
                    : "text-ink"
                )}
              >
                {data.unassigned_registered_cases}
              </p>
              {data.unassigned_registered_cases > 0 && canReadAllCases ? (
                <Link
                  href={UNASSIGNED_CASES_HREF}
                  className="group mt-1 inline-flex items-center gap-1 text-xs font-semibold text-gold-hover transition-colors hover:text-ink"
                >
                  <span>Assign in Cases</span>
                  <ArrowRight
                    strokeWidth={1.7}
                    className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </Link>
              ) : (
                <p className="mt-1 text-xs text-ink-muted">
                  Active dockets awaiting owner
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFilter("high_load")}
              className={cn(
                "bg-surface p-5 text-left transition-colors hover:bg-canvas/70 sm:p-6 cursor-pointer",
                filter === "high_load" && "bg-gold-soft/35"
              )}
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Team utilization
              </p>
              <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {Number.isInteger(teamTotals.pct)
                  ? `${teamTotals.pct}%`
                  : `${teamTotals.pct.toFixed(1)}%`}
              </p>
              <p className="mt-1 text-xs tabular-nums text-ink-muted">
                {teamTotals.activeCases} / {teamTotals.totalCap} total slots
              </p>
            </button>
          </section>
        )
      )}

      {data && data.unassigned_registered_cases > 0 && canReadAllCases && (
        <AlertBanner
          variant="info"
          title={`${data.unassigned_registered_cases} registered case${
            data.unassigned_registered_cases === 1 ? "" : "s"
          } need a Case Manager`}
          message="Open the filtered list to assign unassigned active cases across available coordinators."
          action={
            <Link
              href={UNASSIGNED_CASES_HREF}
              className="font-semibold text-ink underline decoration-gold underline-offset-4"
            >
              View unassigned cases
            </Link>
          }
        />
      )}

      {/* Ranked Leaderboard */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter team workload"
            className="flex items-center gap-1 overflow-x-auto pb-0.5 lg:pb-0"
          >
            {TEAM_FILTERS.map((t) => {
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
                      layoutId="team-filter-pill"
                      transition={{ duration: 0.22, ease: EASE_SLEEK }}
                      className="absolute inset-0 rounded-full border border-gold/35 bg-gold-soft"
                    />
                  )}
                  <span className="relative z-10 tabular-nums">
                    {t.label} ({filterCounts[t.id]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search
                strokeWidth={1.6}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by name or team…"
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

            <button
              type="button"
              onClick={() =>
                setSortOrder((s) => (s === "highest" ? "lowest" : "highest"))
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:border-gold/55 cursor-pointer"
            >
              <ArrowDownUp strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
              <span>
                {sortOrder === "highest" ? "Highest load" : "Lowest load"}
              </span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : filteredManagers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <Users strokeWidth={1.5} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              No active managers match this view
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Switch back to All active or clear your search to see the full
              roster.
            </p>
            {(filter !== "all" || searchQuery) && (
              <div className="mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Show all active
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border/80">
            {filteredManagers.map((m, idx) => {
              const nameBlock = (
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-5 shrink-0 font-mono text-[11px] font-medium tabular-nums text-ink-muted/75">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[11px] font-semibold text-white">
                    {getInitials(m.full_name)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-ink transition-colors group-hover:text-gold-hover">
                        {m.full_name}
                      </span>
                      {m.staff_code && (
                        <span className="rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                          {m.staff_code}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                      {[m.designation, m.department]
                        .filter(Boolean)
                        .join(" · ") || m.email || "Coordinator"}
                    </p>
                  </div>
                </div>
              );

              return (
                <div
                  key={m.user_id}
                  className="group grid grid-cols-1 items-center gap-4 px-5 py-4 transition-colors hover:bg-canvas/65 lg:grid-cols-12 lg:px-6"
                >
                  <div className="min-w-0 lg:col-span-5">
                    {canRead ? (
                      <Link
                        href={`/case-managers/${m.user_id}`}
                        className="block"
                      >
                        {nameBlock}
                      </Link>
                    ) : (
                      nameBlock
                    )}
                  </div>

                  <div className="flex items-center lg:col-span-2">
                    <Badge
                      variant={
                        m.is_available_for_assignment ? "gold" : "neutral"
                      }
                      size="sm"
                      dot
                    >
                      {m.is_available_for_assignment
                        ? "Available"
                        : "Unavailable"}
                    </Badge>
                  </div>

                  <div className="lg:col-span-4">
                    <CapacityBar
                      totalActive={m.total_active}
                      maxActive={m.max_active_cases}
                      utilizationPct={m.utilization_pct}
                      primaryCount={m.primary_count}
                      coManagerCount={m.co_manager_count}
                      pausedCount={m.paused_count}
                      showBreakdown
                    />
                  </div>

                  <div className="flex lg:col-span-1 lg:justify-end">
                    {canRead && (
                      <Link
                        href={`/case-managers/${m.user_id}`}
                        aria-label={`Open ${m.full_name}`}
                        title="Open profile"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-surface hover:text-gold-hover"
                      >
                        <ArrowUpRight strokeWidth={1.6} className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <CaseManagerFormDrawer
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
      />
    </div>
  );
}