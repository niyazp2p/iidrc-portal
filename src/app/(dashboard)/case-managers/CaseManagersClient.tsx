"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { CapacityBar } from "@/components/case-managers/CapacityBar";
import { CaseManagerFormDrawer } from "@/components/case-managers/CaseManagerFormDrawer";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import {
  useCaseManagersList,
  useTeamMonitoring,
} from "@/hooks/useCaseManagers";
import { parseApiError } from "@/lib/api/errors";
import { EASE_SLEEK } from "@/lib/motion";
import { getInitials } from "@/lib/navigation";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  CaseManagerListItem,
  CaseManagerListParams,
} from "@/types/caseManagers";
import type { UserStatus } from "@/types/rbac";

type AvailabilityTab = "all" | "available" | "unavailable";

const TABS: Array<{ id: AvailabilityTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "available", label: "Available" },
  { id: "unavailable", label: "Unavailable" },
];

const STATUS_FILTERS: Array<{ value: "" | UserStatus; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "LOCKED", label: "Locked" },
  { value: "PENDING", label: "Pending" },
];

const PAGE_SIZE = 20;
const UNASSIGNED_CASES_HREF = "/cases?tab=active&unassigned=1";

export function CaseManagersClient() {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canRead = hasPermission("staff:cm:read");
  const canCreate = hasPermission("staff:cm:create");
  const canUpdate = hasPermission("staff:cm:update");
  const canMonitor = hasPermission("staff:cm:monitor");
  const canReadAllCases = hasPermission("cases:read:all");

  const [tab, setTab] = useState<AvailabilityTab>("all");
  const [statusFilter, setStatusFilter] = useState<"" | UserStatus>("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingManager, setEditingManager] =
    useState<CaseManagerListItem | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const queryParams = useMemo<CaseManagerListParams>(() => {
    const p: CaseManagerListParams = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    };
    if (debouncedSearch) p.search = debouncedSearch;
    if (statusFilter) p.status = statusFilter;
    if (tab === "available") p.is_available = true;
    else if (tab === "unavailable") p.is_available = false;
    return p;
  }, [tab, statusFilter, debouncedSearch, page]);

  const { data, isLoading, isFetching, error, refetch } = useCaseManagersList(
    queryParams,
    canRead
  );

  const monitoringQuery = useTeamMonitoring(canRead && canMonitor);

  const highLoadCount = useMemo(() => {
    const list = monitoringQuery.data?.managers ?? [];
    return list.filter((m) => m.utilization_pct >= 80).length;
  }, [monitoringQuery.data]);

  if (!canRead) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">
          {canMonitor ? "Directory view restricted" : "Access restricted"}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          {canMonitor
            ? "You can monitor active team workload, though full directory access is restricted."
            : "You don’t have permission to view the Case Managers directory."}
        </p>
        <div className="mt-5 flex items-center justify-center gap-2.5">
          {canMonitor && (
            <Link href="/case-managers/team">
              <Button size="sm">Open team workload</Button>
            </Link>
          )}
          <Link href="/dashboard">
            <Button variant="secondary" size="sm">
              Back to overview
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(debouncedSearch || statusFilter || tab !== "all");
  const apiError = error ? parseApiError(error) : null;
  const monitoring = monitoringQuery.data;

  function resetFilters() {
    setTab("all");
    setStatusFilter("");
    setSearchInput("");
    setDebouncedSearch("");
    setPage(0);
  }

  function openCreateDrawer() {
    setDrawerMode("create");
    setEditingManager(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(cm: CaseManagerListItem) {
    setDrawerMode("edit");
    setEditingManager(cm);
    setDrawerOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">
            Case Managers
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            {total === 1
              ? "1 coordinator"
              : `${total.toLocaleString("en-IN")} coordinators`}{" "}
            managing active disputes and workload capacity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canMonitor && (
            <Link href="/case-managers/team">
              <Button variant="secondary" size="md">
                <BarChart3
                  strokeWidth={1.6}
                  className="h-4 w-4 text-gold-hover"
                />
                <span>Team workload</span>
              </Button>
            </Link>
          )}
          {canCreate && (
            <Button size="md" onClick={openCreateDrawer}>
              <Plus strokeWidth={1.75} className="h-4 w-4" />
              <span>Add Case Manager</span>
            </Button>
          )}
        </div>
      </section>

      {/* Live Interconnected KPI Strip (when monitor permission is held) */}
      {canMonitor && monitoring && (
        <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setTab("all");
              setStatusFilter("ACTIVE");
              setPage(0);
            }}
            className="bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Active managers
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {monitoring.total_managers}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Enabled coordinator accounts
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("available");
              setStatusFilter("");
              setPage(0);
            }}
            className={cn(
              "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
              tab === "available" && "bg-gold-soft/35"
            )}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Available now
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-emerald-700">
              {monitoring.available_managers}
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
              of {monitoring.total_managers} open for work
            </p>
          </button>

          {canReadAllCases ? (
            <Link
              href={UNASSIGNED_CASES_HREF}
              className="group bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5"
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Unassigned cases
              </p>
              <p
                className={cn(
                  "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
                  monitoring.unassigned_registered_cases > 0
                    ? "text-amber-700"
                    : "text-ink"
                )}
              >
                {monitoring.unassigned_registered_cases}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-gold-hover group-hover:text-ink">
                <span>
                  {monitoring.unassigned_registered_cases > 0
                    ? "Assign in Cases"
                    : "View Cases"}
                </span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          ) : (
            <div className="bg-surface p-4 sm:p-5">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Unassigned cases
              </p>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {monitoring.unassigned_registered_cases}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Awaiting owner
              </p>
            </div>
          )}

          <Link
            href="/case-managers/team"
            className="group bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              High load (80%+)
            </p>
            <p
              className={cn(
                "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
                highLoadCount > 0 ? "text-red-700" : "text-ink"
              )}
            >
              {highLoadCount}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
              <span>Inspect workload</span>
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </p>
          </Link>
        </section>
      )}

      {/* Main Directory Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 lg:pb-0">
            <div
              role="tablist"
              aria-label="Filter case managers by availability"
              className="flex items-center gap-1"
            >
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(t.id);
                      setPage(0);
                    }}
                    className={cn(
                      "relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      active ? "text-ink" : "text-ink-muted hover:text-ink"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="cm-tab-pill"
                        transition={{ duration: 0.22, ease: EASE_SLEEK }}
                        className="absolute inset-0 rounded-full border border-gold/35 bg-gold-soft"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {!isLoading && !apiError && (
              <span className="hidden shrink-0 rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-muted sm:inline-flex">
                {total} total
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 lg:w-64">
              <Search
                strokeWidth={1.6}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, email, staff ID, or team…"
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
              aria-label="Filter by account status"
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
                aria-label="Reset filters"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink cursor-pointer"
              >
                <RotateCcw strokeWidth={1.6} className="h-3.5 w-3.5" />
                <span className="sm:hidden lg:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Error */}
        {apiError && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load case managers"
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
          </div>
        )}

        {/* Content */}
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
              No case managers found
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {hasFilters
                ? "Try clearing your search or selecting a different filter."
                : "Add your first Case Manager to begin assigning disputes."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
              {canCreate && (
                <Button size="sm" onClick={openCreateDrawer}>
                  Add Case Manager
                </Button>
              )}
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
                    <th className="px-5 py-3">Manager</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Availability</th>
                    <th className="w-52 px-4 py-3">Active load</th>
                    <th className="px-4 py-3">Last sign-in</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {items.map((cm) => (
                    <tr
                      key={cm.user_id}
                      className="group transition-colors hover:bg-canvas/70"
                    >
                      <td className="max-w-[260px] px-5 py-3.5">
                        <Link
                          href={`/case-managers/${cm.user_id}`}
                          className="flex min-w-0 items-center gap-3"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10px] font-semibold tracking-[0.02em] text-white">
                            {getInitials(cm.full_name)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
                                {cm.full_name}
                              </span>
                              {cm.staff_code && (
                                <span className="shrink-0 rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                  {cm.staff_code}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                              {cm.email ?? "No email on record"}
                            </p>
                          </div>
                        </Link>
                      </td>

                      <td className="max-w-[190px] px-4 py-3.5">
                        <p className="truncate font-medium text-ink">
                          {cm.department ?? "—"}
                        </p>
                        {cm.designation && (
                          <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                            {cm.designation}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <UserStatusBadge status={cm.status} />
                      </td>

                      <td className="px-4 py-3.5">
                        <Badge
                          variant={
                            cm.is_available_for_assignment ? "gold" : "neutral"
                          }
                          size="sm"
                          dot
                        >
                          {cm.is_available_for_assignment
                            ? "Available"
                            : "Paused"}
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5">
                        <CapacityBar
                          compact
                          totalActive={cm.total_active}
                          maxActive={cm.max_active_cases}
                          utilizationPct={cm.utilization_pct}
                        />
                        <p className="mt-1 text-[10.5px] tabular-nums text-ink-muted">
                          {cm.primary_count} primary · {cm.co_manager_count} co
                          {cm.paused_count > 0
                            ? ` (${cm.paused_count} hold)`
                            : ""}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                        {cm.last_login_at
                          ? formatISTDate(cm.last_login_at)
                          : "Never"}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => openEditDrawer(cm)}
                              aria-label={`Edit ${cm.full_name}`}
                              title="Edit profile"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-surface hover:text-ink cursor-pointer"
                            >
                              <Pencil strokeWidth={1.6} className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <Link
                            href={`/case-managers/${cm.user_id}`}
                            aria-label={`Open ${cm.full_name}`}
                            title="Open profile"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-surface hover:text-gold-hover"
                          >
                            <ArrowUpRight strokeWidth={1.6} className="h-4 w-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-border md:hidden">
              {items.map((cm) => (
                <Link
                  key={cm.user_id}
                  href={`/case-managers/${cm.user_id}`}
                  className="block px-4 py-4 transition-colors active:bg-canvas"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10px] font-semibold text-white">
                        {getInitials(cm.full_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {cm.full_name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-ink-muted">
                          {cm.staff_code ?? cm.email ?? "—"}
                        </p>
                      </div>
                    </div>
                    <UserStatusBadge status={cm.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                    <Badge
                      variant={
                        cm.is_available_for_assignment ? "gold" : "neutral"
                      }
                      size="sm"
                      dot
                    >
                      {cm.is_available_for_assignment ? "Available" : "Paused"}
                    </Badge>
                    {(cm.designation || cm.department) && (
                      <span className="truncate">
                        {[cm.designation, cm.department]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    <CapacityBar
                      compact
                      totalActive={cm.total_active}
                      maxActive={cm.max_active_cases}
                      utilizationPct={cm.utilization_pct}
                    />
                  </div>
                </Link>
              ))}
            </div>

            {/* Pagination Footer */}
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
      </section>

      <CaseManagerFormDrawer
        open={drawerOpen}
        mode={drawerMode}
        initial={editingManager}
        onClose={() => {
          setDrawerOpen(false);
          setEditingManager(null);
        }}
      />
    </div>
  );
}