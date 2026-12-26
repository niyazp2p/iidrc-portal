"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Inbox,
  KeyRound,
  PauseCircle,
  Plus,
  ShieldCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { CapacityBar } from "@/components/case-managers/CapacityBar";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { useImportBatches } from "@/hooks/useCaseImports";
import {
  useMyCaseManagerDashboard,
  useTeamMonitoring,
} from "@/hooks/useCaseManagers";
import { useCasesList, useReviewQueue } from "@/hooks/useCases";
import { useRecentJobs } from "@/hooks/useJobStatus";
import { parseApiError } from "@/lib/api/errors";
import { formatCurrency } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import {
  formatJobType,
  getNavGroupsForUser,
  JOB_STATUS_BADGE,
  JOB_VIEW_PERMISSIONS,
  ROLE_BADGE_VARIANTS,
  ROLE_LABELS,
} from "@/lib/navigation";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { CaseStatus } from "@/types/cases";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardClient() {
  const user = useAuthStore((s) => s.user);
  const hasRole = useAuthStore((s) => s.hasRole);
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const getPrimaryRole = useAuthStore((s) => s.getPrimaryRole);

  const [greeting, setGreeting] = useState("Welcome back");
  const [todayLabel, setTodayLabel] = useState("");
  const [showPermissions, setShowPermissions] = useState(false);

  const isCaseManager = hasRole("CASE_MANAGER");
  const canReadCases = hasAnyPermission("cases:read:all", "cases:read:assigned");
  const canCreateCase = hasPermission("cases:create");
  const canReview = hasPermission("cases:review");
  const canMonitor = hasPermission("staff:cm:monitor");
  const canReadAllImports = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:confirm"
  );
  const canReadImports =
    canReadAllImports || hasPermission("imports:batch:read:assigned");
  const canUploadImport = hasPermission("imports:batch:upload");
  const canViewJobs = hasAnyPermission(...JOB_VIEW_PERMISSIONS);

  // Case Manager self-dashboard
  const {
    data: cmDash,
    isLoading: cmDashLoading,
    error: cmDashError,
    refetch: refetchCmDash,
  } = useMyCaseManagerDashboard(isCaseManager);

  // Operational KPI queries
  const activeCasesQuery = useCasesList(
    {
      status: "REGISTERED" as CaseStatus,
      is_archived: false,
      limit: 1,
      offset: 0,
    },
    Boolean(user) && canReadCases
  );
  const pausedCasesQuery = useCasesList(
    { is_paused: true, limit: 1, offset: 0 },
    Boolean(user) && canReadCases && !canReview
  );
  const archivedCasesQuery = useCasesList(
    { is_archived: true, limit: 1, offset: 0 },
    Boolean(user) && canReadCases && !canReadImports
  );
  const recentCasesQuery = useCasesList(
    { limit: 5, offset: 0 },
    Boolean(user) && canReadCases
  );

  const reviewQueueQuery = useReviewQueue(
    { limit: 4, offset: 0 },
    Boolean(user) && canReview
  );
  const monitoringQuery = useTeamMonitoring(Boolean(user) && canMonitor);
  const importsCountQuery = useImportBatches(
    { limit: 1, offset: 0 },
    Boolean(user) && canReadImports
  );
  const unassignedBatchesQuery = useImportBatches(
    { unassigned_only: true, limit: 1, offset: 0 },
    Boolean(user) && canReadAllImports
  );
  const { data: jobsData, isLoading: jobsLoading } = useRecentJobs({
    enabled: Boolean(user) && canViewJobs,
    params: { limit: 5, offset: 0 },
  });

  useEffect(() => {
    setGreeting(getGreeting());
    setTodayLabel(formatISTDate(new Date()));
  }, []);

  if (!user) return null;

  const firstName = user.full_name.trim().split(/\s+/)[0] ?? user.full_name;
  const primaryRole = getPrimaryRole();
  const roleLabel = primaryRole ? ROLE_LABELS[primaryRole] : "Staff";
  const roleVariant = primaryRole ? ROLE_BADGE_VARIANTS[primaryRole] : "neutral";
  const delegatedCount = user.delegated_permissions.length;

  const moduleCards = getNavGroupsForUser(user, hasAnyPermission)
    .flatMap((g) => g.items)
    .filter((item) => item.id !== "dashboard");
  const hasOddDesktopCell = moduleCards.length % 2 === 1;

  const activeTotal = activeCasesQuery.data?.total ?? 0;
  const allCasesTotal = recentCasesQuery.data?.total ?? 0;
  const reviewTotal = reviewQueueQuery.data?.total ?? 0;
  const pausedTotal = pausedCasesQuery.data?.total ?? 0;
  const archivedTotal = archivedCasesQuery.data?.total ?? 0;
  const unassignedCasesTotal =
    monitoringQuery.data?.unassigned_registered_cases ?? 0;
  const importsTotal = importsCountQuery.data?.total ?? 0;
  const unassignedBatchesTotal = unassignedBatchesQuery.data?.total ?? 0;

  const recentCases = recentCasesQuery.data?.items ?? [];
  const reviewItems = reviewQueueQuery.data?.items ?? [];

  const attentionItems: Array<{ label: string; href: string }> = [];
  if (canReview && reviewTotal > 0) {
    attentionItems.push({
      label: `${reviewTotal} case${reviewTotal === 1 ? "" : "s"} awaiting review`,
      href: "/cases/review-queue",
    });
  }
  if (canMonitor && unassignedCasesTotal > 0) {
    attentionItems.push({
      label: `${unassignedCasesTotal} unassigned active case${unassignedCasesTotal === 1 ? "" : "s"}`,
      href: "/cases?tab=active&unassigned=1",
    });
  }
  if (canReadAllImports && unassignedBatchesTotal > 0) {
    attentionItems.push({
      label: `${unassignedBatchesTotal} unassigned import batch${unassignedBatchesTotal === 1 ? "" : "es"}`,
      href: "/imports",
    });
  }

  return (
    <div className="space-y-6">
      {/* Executive Welcome Header */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            {todayLabel && (
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                {todayLabel}
              </span>
            )}
            <Badge variant={roleVariant} size="sm" dot>
              {roleLabel}
            </Badge>
            {user.staff_code && (
              <Badge variant="neutral" size="sm">
                <span className="font-mono">{user.staff_code}</span>
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[28px]">
            {greeting}, {firstName}.
          </h1>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink-muted">
            Here is your live operational overview across active proceedings and
            queues.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {canReview && (
            <Link href="/cases/review-queue">
              <Button variant="secondary" size="sm">
                <Inbox strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
                <span>Review queue</span>
                {reviewTotal > 0 && (
                  <span className="ml-0.5 rounded-full bg-gold px-1.5 py-[1px] text-[10px] font-semibold tabular-nums text-white">
                    {reviewTotal}
                  </span>
                )}
              </Button>
            </Link>
          )}
          {(canUploadImport || canReadImports) && (
            <Link href="/imports">
              <Button variant="secondary" size="sm">
                <FileSpreadsheet
                  strokeWidth={1.6}
                  className="h-3.5 w-3.5 text-gold-hover"
                />
                <span>Bulk import</span>
              </Button>
            </Link>
          )}
          {(canCreateCase || canReview) && (
            <Link href="/cases/new">
              <Button size="sm">
                <Plus strokeWidth={1.75} className="h-3.5 w-3.5" />
                <span>New single case</span>
              </Button>
            </Link>
          )}
        </div>
      </section>

      {/* Attention Needed Strip (only renders when queues need action) */}
      {attentionItems.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold-soft/55 px-4 py-3 text-xs sm:px-5">
          <div className="flex items-center gap-2 font-semibold text-ink">
            <AlertCircle
              strokeWidth={1.7}
              className="h-4 w-4 shrink-0 text-gold-hover"
            />
            <span>Needs attention</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {attentionItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group inline-flex items-center gap-1 rounded-full border border-gold/35 bg-surface px-3 py-1 text-[11px] font-semibold text-ink transition-colors hover:border-gold hover:text-gold-hover"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Case Manager Live Self-Dashboard (strictly role: CASE_MANAGER) */}
      {isCaseManager && (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 sm:px-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink">
                  My caseload
                </h2>
                {cmDash && (
                  <Badge
                    variant={
                      cmDash.is_available_for_assignment ? "gold" : "neutral"
                    }
                    size="sm"
                    dot
                  >
                    {cmDash.is_available_for_assignment
                      ? "Available"
                      : "Assignments paused"}
                  </Badge>
                )}
              </div>
              {cmDash && (cmDash.designation || cmDash.department) && (
                <p className="mt-0.5 text-xs text-ink-muted">
                  {[cmDash.designation, cmDash.department]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>

            <Link
              href="/cases"
              className="group inline-flex items-center gap-1 text-xs font-semibold text-gold-hover transition-colors hover:text-ink"
            >
              <span>Open my cases</span>
              <ArrowRight
                strokeWidth={1.65}
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
          </div>

          {cmDashError ? (
            <div className="p-5">
              <AlertBanner
                variant="error"
                title="Could not load caseload"
                message={parseApiError(cmDashError).message}
                action={
                  <button
                    type="button"
                    onClick={() => void refetchCmDash()}
                    className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
                  >
                    Retry
                  </button>
                }
              />
            </div>
          ) : cmDashLoading || !cmDash ? (
            <div className="p-5 sm:p-6">
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : (
            <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
              <div className="bg-surface p-5 sm:p-6 lg:col-span-2">
                <p className="mb-2.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Active capacity
                </p>
                <CapacityBar
                  totalActive={cmDash.total_active}
                  maxActive={cmDash.max_active_cases}
                  utilizationPct={cmDash.utilization_pct}
                  primaryCount={cmDash.primary_count}
                  coManagerCount={cmDash.co_manager_count}
                  pausedCount={cmDash.paused_count}
                  showBreakdown
                />
              </div>

              <div className="bg-surface p-5 sm:p-6">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  New (last 7 days)
                </p>
                <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                  {cmDash.newly_assigned_last_7_days}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Recently assigned to you
                </p>
              </div>

              <Link
                href="/cases?tab=paused"
                className="group bg-surface p-5 transition-colors hover:bg-canvas/70 sm:p-6"
              >
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  On hold
                </p>
                <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                  {cmDash.paused_count}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
                  <span>View paused cases</span>
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </p>
              </Link>
            </div>
          )}
        </section>
      )}

      {/* Live 4-Card Interactive Operational KPI Strip */}
      {canReadCases && (
        <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
          <Link
            href="/cases?tab=active"
            className="group bg-surface p-4 transition-colors hover:bg-canvas/70 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Active cases
              </p>
              <Briefcase
                strokeWidth={1.6}
                className="h-4 w-4 shrink-0 text-gold-hover"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {activeCasesQuery.isLoading
                ? "—"
                : activeTotal.toLocaleString("en-IN")}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
              <span>Registered dockets</span>
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </p>
          </Link>

          {canReview ? (
            <Link
              href="/cases/review-queue"
              className="group bg-surface p-4 transition-colors hover:bg-canvas/70 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Review queue
                </p>
                <Inbox
                  strokeWidth={1.6}
                  className="h-4 w-4 shrink-0 text-gold-hover"
                />
              </div>
              <p
                className={cn(
                  "mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
                  reviewTotal > 0 ? "text-gold-hover" : "text-ink"
                )}
              >
                {reviewQueueQuery.isLoading ? "—" : reviewTotal}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
                <span>Awaiting decision</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          ) : (
            <Link
              href="/cases?tab=paused"
              className="group bg-surface p-4 transition-colors hover:bg-canvas/70 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  On hold
                </p>
                <PauseCircle
                  strokeWidth={1.6}
                  className="h-4 w-4 shrink-0 text-ink-muted"
                />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {pausedCasesQuery.isLoading ? "—" : pausedTotal}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
                <span>Temporarily paused</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          )}

          {canMonitor ? (
            <Link
              href="/cases?tab=active&unassigned=1"
              className="group bg-surface p-4 transition-colors hover:bg-canvas/70 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Unassigned
                </p>
                <UserX
                  strokeWidth={1.6}
                  className={cn(
                    "h-4 w-4 shrink-0",
                    unassignedCasesTotal > 0
                      ? "text-amber-600"
                      : "text-ink-muted"
                  )}
                />
              </div>
              <p
                className={cn(
                  "mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
                  unassignedCasesTotal > 0 ? "text-amber-700" : "text-ink"
                )}
              >
                {monitoringQuery.isLoading ? "—" : unassignedCasesTotal}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
                <span>Need a Case Manager</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          ) : (
            <Link
              href="/cases"
              className="group bg-surface p-4 transition-colors hover:bg-canvas/70 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Total cases
                </p>
                <Briefcase
                  strokeWidth={1.6}
                  className="h-4 w-4 shrink-0 text-ink-muted"
                />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {recentCasesQuery.isLoading
                  ? "—"
                  : allCasesTotal.toLocaleString("en-IN")}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
                <span>All accessible records</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          )}

          {canReadImports ? (
            <Link
              href="/imports"
              className="group bg-surface p-4 transition-colors hover:bg-canvas/70 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Import batches
                </p>
                <FileSpreadsheet
                  strokeWidth={1.6}
                  className="h-4 w-4 shrink-0 text-gold-hover"
                />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {importsCountQuery.isLoading ? "—" : importsTotal}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
                <span>Active bulk uploads</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          ) : (
            <Link
              href="/cases?tab=archived"
              className="group bg-surface p-4 transition-colors hover:bg-canvas/70 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Closed
                </p>
                <CheckCircle2
                  strokeWidth={1.6}
                  className="h-4 w-4 shrink-0 text-emerald-600"
                />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {archivedCasesQuery.isLoading ? "—" : archivedTotal}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted group-hover:text-ink">
                <span>Archived &amp; settled</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          )}
        </section>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Recent Cases + Workspace Modules (8 cols) */}
        <div className="min-w-0 space-y-6 lg:col-span-8">
          {/* Recent Cases Feed */}
          {canReadCases && (
            <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5 sm:px-6">
                <div>
                  <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink">
                    Recent cases
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Latest dockets across your accessible portfolio.
                  </p>
                </div>
                <Link
                  href="/cases"
                  className="group inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-gold-hover transition-colors hover:text-ink"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              {recentCasesQuery.isLoading ? (
                <div className="space-y-2.5 p-5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                  ))}
                </div>
              ) : recentCases.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <p className="text-sm font-semibold text-ink">No cases yet</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Create a single case or upload a bulk spreadsheet to begin.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/80">
                  {recentCases.map((item) => (
                    <Link
                      key={item.id}
                      href={`/cases/${item.id}`}
                      className="group flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition-colors hover:bg-canvas/70 sm:px-6"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-ink">
                            {item.case_no ?? "Draft"}
                          </span>
                          <CaseStatusBadge
                            status={item.status}
                            isPaused={item.is_sla_paused}
                          />
                          {item.loan_id && (
                            <span className="hidden rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted sm:inline">
                              {item.loan_id}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
                          {item.title}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-4 text-right tabular-nums">
                        <div className="hidden sm:block">
                          <p className="font-semibold text-ink">
                            {formatCurrency(item.claim_amount, item.currency)}
                          </p>
                          <p className="text-[10.5px] text-ink-muted">
                            Stage {String(item.current_stage).padStart(2, "0")}/11
                            {" · "}
                            {formatISTDate(item.created_at)}
                          </p>
                        </div>
                        <ArrowUpRight
                          strokeWidth={1.6}
                          className="h-4 w-4 text-ink-muted transition-colors group-hover:text-gold-hover"
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Architectural Hairline Module Directory */}
          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5 sm:px-6">
              <div>
                <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink">
                  Workspace modules
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Filtered automatically based on your role and active
                  delegations.
                </p>
              </div>
              <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-ink-muted">
                {moduleCards.length} enabled
              </span>
            </div>

            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2">
              {moduleCards.map((item) => {
                const Icon = item.icon;
                const sharedClass =
                  "group relative flex w-full items-start gap-3.5 bg-surface px-5 py-4 text-left transition-colors duration-150 hover:bg-canvas/75 sm:px-6";

                const inner = (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[2.5px] origin-center scale-y-0 bg-gold transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-y-100"
                    />
                    <Icon
                      strokeWidth={1.55}
                      className={cn(
                        "mt-0.5 h-[17px] w-[17px] shrink-0 transition-colors duration-150",
                        item.ready
                          ? "text-ink-muted group-hover:text-gold-hover"
                          : "text-ink-muted/60"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-ink sm:text-sm">
                          {item.label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {!item.ready && (
                            <span className="rounded-md border border-border bg-canvas px-1.5 py-[1px] text-[9px] font-medium text-ink-muted">
                              Soon
                            </span>
                          )}
                          <ArrowUpRight
                            strokeWidth={1.6}
                            className="h-3.5 w-3.5 text-ink-muted/45 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-gold-hover"
                          />
                        </div>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </div>
                  </>
                );

                if (item.ready) {
                  return (
                    <Link key={item.id} href={item.href} className={sharedClass}>
                      {inner}
                    </Link>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      toast.info(`${item.label} opens in the next build phase.`)
                    }
                    className={cn(sharedClass, "cursor-pointer")}
                  >
                    {inner}
                  </button>
                );
              })}

              {hasOddDesktopCell && (
                <div aria-hidden="true" className="hidden bg-canvas/35 sm:block" />
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Review Queue, Jobs & Account (4 cols, sticky) */}
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:col-span-4">
          {/* Review Queue Preview */}
          {canReview && (
            <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Review queue ({reviewTotal})
                </h2>
                <Link
                  href="/cases/review-queue"
                  className="text-[11px] font-semibold text-gold-hover hover:text-ink"
                >
                  Open queue
                </Link>
              </div>

              {reviewQueueQuery.isLoading ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-11 w-full rounded-xl" />
                  <Skeleton className="h-11 w-full rounded-xl" />
                </div>
              ) : reviewItems.length === 0 ? (
                <div className="flex items-center gap-2.5 px-4 py-5 text-xs text-ink-muted sm:px-5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Queue is clear. No submissions waiting.</span>
                </div>
              ) : (
                <div className="divide-y divide-border/80">
                  {reviewItems.map((item) => (
                    <Link
                      key={item.id}
                      href={`/cases/${item.id}`}
                      className="group flex items-start justify-between gap-2 px-4 py-3 text-xs transition-colors hover:bg-canvas/70 sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink group-hover:text-gold-hover">
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] tabular-nums text-ink-muted">
                          {item.dispute_category} ·{" "}
                          {formatISTDate(item.submitted_at ?? item.created_at)}
                        </p>
                      </div>
                      <span className="shrink-0">
                        <CaseStatusBadge status={item.status} />
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Compact Background Activity */}
          {canViewJobs && (
            <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Background jobs
                </h2>
                <span className="text-[10.5px] font-medium text-ink-muted">
                  Auto-sync
                </span>
              </div>

              {jobsLoading ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-10 w-full rounded-xl" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ) : !jobsData?.items.length ? (
                <p className="px-4 py-5 text-xs text-ink-muted sm:px-5">
                  No recent background tasks recorded.
                </p>
              ) : (
                <div className="divide-y divide-border/80">
                  {jobsData.items.map((job) => {
                    const meta = JOB_STATUS_BADGE[job.status] ?? {
                      label: job.status,
                      variant: "neutral" as const,
                    };
                    return (
                      <div
                        key={job.id}
                        className="space-y-2 px-4 py-3 text-xs sm:px-5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">
                              {formatJobType(job.job_type)}
                            </p>
                            <p className="mt-0.5 truncate text-[10px] tabular-nums text-ink-muted">
                              {job.finished_at_ist || job.created_at_ist}
                            </p>
                          </div>
                          <span className="shrink-0">
                            <Badge variant={meta.variant} size="sm" dot>
                              {meta.label}
                            </Badge>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border/75">
                            <div
                              style={{ width: `${job.progress_pct}%` }}
                              className={cn(
                                "h-full rounded-full transition-[width] duration-300",
                                job.status === "FAILED"
                                  ? "bg-red-500"
                                  : job.status === "PARTIAL"
                                    ? "bg-amber-500"
                                    : job.status === "COMPLETED"
                                      ? "bg-emerald-500"
                                      : "bg-gold"
                              )}
                            />
                          </div>
                          <span className="w-8 text-right text-[10px] tabular-nums text-ink-muted">
                            {job.progress_pct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Compact Account & Security Card + Collapsible Permissions */}
          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
            <div className="space-y-3 p-4 text-xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Account &amp; security
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  Active
                </span>
              </div>

              <div className="space-y-1">
                <p className="truncate font-semibold text-ink">
                  {user.email ?? user.staff_code ?? user.full_name}
                </p>
                <p className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-gold-hover" />
                  <span>
                    {user.effective_permissions.length} permissions
                    {delegatedCount > 0 ? ` (${delegatedCount} delegated)` : ""}
                  </span>
                </p>
              </div>

              <Link
                href="/change-password"
                className="group inline-flex items-center gap-1.5 pt-0.5 text-xs font-semibold text-gold-hover transition-colors hover:text-ink"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Update password</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            <div className="border-t border-border/80 bg-canvas/45">
              <button
                type="button"
                onClick={() => setShowPermissions((prev) => !prev)}
                aria-expanded={showPermissions}
                className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-[11px] font-medium text-ink-muted transition-colors hover:text-ink sm:px-5 cursor-pointer"
              >
                <span>Assigned permission keys</span>
                <ChevronDown
                  strokeWidth={1.6}
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                    showPermissions && "rotate-180 text-ink"
                  )}
                />
              </button>

              <AnimatePresence initial={false}>
                {showPermissions && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: EASE_SLEEK }}
                    className="overflow-hidden border-t border-border/70"
                  >
                    <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto p-4 sm:px-5">
                      {user.effective_permissions.map((perm) => (
                        <span
                          key={perm}
                          className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-muted"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}