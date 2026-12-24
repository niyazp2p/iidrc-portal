"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { CapacityBar } from "@/components/case-managers/CapacityBar";
import { useMyCaseManagerDashboard } from "@/hooks/useCaseManagers";
import { useRecentJobs } from "@/hooks/useJobStatus";
import { parseApiError } from "@/lib/api/errors";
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

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardClient() {
  const user = useAuthStore((s) => s.user);
  const hasRole = useAuthStore((s) => s.hasRole);
  const getPrimaryRole = useAuthStore((s) => s.getPrimaryRole);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const [greeting, setGreeting] = useState("Welcome back");
  const [todayLabel, setTodayLabel] = useState("");
  const [showPermissions, setShowPermissions] = useState(false);

  const isCaseManager = hasRole("CASE_MANAGER");
  const {
    data: cmDash,
    isLoading: cmDashLoading,
    error: cmDashError,
    refetch: refetchCmDash,
  } = useMyCaseManagerDashboard(isCaseManager);

  const canViewJobs = hasAnyPermission(...JOB_VIEW_PERMISSIONS);
  const { data: jobsData, isLoading: jobsLoading } = useRecentJobs({
    enabled: canViewJobs,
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

  return (
    <div className="space-y-7">
      {/* Executive Welcome Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          {todayLabel && (
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
              {todayLabel}
            </p>
          )}
          <h2 className="mt-1.5 text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[28px]">
            {greeting}, {firstName}.
          </h2>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink-muted">
            Your workspace is active. Available sections reflect your assigned permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={roleVariant} dot>
            {roleLabel}
          </Badge>
          {user.staff_code && (
            <Badge variant="neutral">
              <span className="font-mono">{user.staff_code}</span>
            </Badge>
          )}
        </div>
      </section>

      {/* Case Manager Live Self-Dashboard (strictly role: CASE_MANAGER) */}
      {isCaseManager && (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold tracking-[-0.01em] text-ink">
                  My caseload
                </h3>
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
              className="group inline-flex items-center gap-1 text-xs font-medium text-gold-hover transition-colors hover:text-ink"
            >
              <span>Open my cases</span>
              <ArrowRight
                strokeWidth={1.6}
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
                    className="font-medium underline decoration-gold underline-offset-4 cursor-pointer"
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
                <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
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
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                  New (last 7 days)
                </p>
                <p className="mt-2.5 text-2xl font-medium tracking-[-0.02em] tabular-nums text-ink">
                  {cmDash.newly_assigned_last_7_days}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Recently assigned to you
                </p>
              </div>

              <div className="bg-surface p-5 sm:p-6">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                  On hold
                </p>
                <p className="mt-2.5 text-2xl font-medium tracking-[-0.02em] tabular-nums text-ink">
                  {cmDash.paused_count}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Included in active total
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Unified Hairline KPI Strip */}
      <section className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="flex flex-col justify-between p-5 transition-colors duration-150 hover:bg-canvas/55 sm:p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Account status
          </p>
          <div className="mt-3 flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-emerald-600"
            />
            <p className="text-xl font-medium tracking-[-0.02em] text-ink">
              Active
            </p>
          </div>
          <p className="mt-1.5 truncate text-xs text-ink-muted">
            {user.email ?? "Signed in with staff ID"}
          </p>
        </div>

        <div className="flex flex-col justify-between p-5 transition-colors duration-150 hover:bg-canvas/55 sm:p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Access scope
          </p>
          <p className="mt-3 text-xl font-medium tracking-[-0.02em] tabular-nums text-ink">
            {user.effective_permissions.length} permissions
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            {delegatedCount > 0
              ? `Includes ${delegatedCount} delegated grant${delegatedCount === 1 ? "" : "s"}`
              : `Granted via ${roleLabel} role`}
          </p>
        </div>

        <div className="flex flex-col justify-between p-5 transition-colors duration-150 hover:bg-canvas/55 sm:p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Security
          </p>
          <p className="mt-3 text-xl font-medium tracking-[-0.02em] text-ink">
            Password active
          </p>
          <div className="mt-1.5">
            <Link
              href="/change-password"
              className="group inline-flex items-center gap-1 text-xs font-medium text-gold-hover transition-colors hover:text-ink"
            >
              <span>Update password</span>
              <ArrowRight
                strokeWidth={1.6}
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* Architectural Hairline Module Directory */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-semibold tracking-[-0.01em] text-ink">
              Workspace modules
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Filtered automatically based on your role and active delegations.
            </p>
          </div>
          <span className="text-[11px] font-medium tabular-nums text-ink-muted">
            {moduleCards.length} enabled
          </span>
        </div>

        <div className="grid grid-cols-1 gap-px bg-border md:grid-cols-2">
          {moduleCards.map((item) => {
            const Icon = item.icon;
            const sharedClass =
              "group relative flex w-full items-start gap-4 bg-surface px-5 py-4.5 text-left transition-colors duration-150 hover:bg-canvas/75 sm:px-6 sm:py-5";

            const inner = (
              <>
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-[2.5px] origin-center scale-y-0 bg-gold transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-y-100"
                />

                <Icon
                  strokeWidth={1.5}
                  className={cn(
                    "mt-0.5 h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                    item.ready
                      ? "text-ink-muted group-hover:text-gold-hover"
                      : "text-ink-muted/65 group-hover:text-ink-muted"
                  )}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-ink transition-transform duration-200 ease-out group-hover:translate-x-[2px]">
                      {item.label}
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      {!item.ready && (
                        <span className="rounded-md border border-border bg-canvas px-1.5 py-[1px] text-[9px] font-medium tracking-[0.04em] text-ink-muted">
                          Soon
                        </span>
                      )}
                      <ArrowUpRight
                        strokeWidth={1.5}
                        className="h-3.5 w-3.5 text-ink-muted/45 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-gold-hover"
                      />
                    </div>
                  </div>

                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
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
            <div aria-hidden="true" className="hidden bg-canvas/35 md:block" />
          )}
        </div>
      </section>

      {/* Live Background Activity (visible only to authorized roles) */}
      {canViewJobs && (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-sm font-semibold tracking-[-0.01em] text-ink">
                Recent background activity
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                Bulk imports, notice batches, and report exports update automatically.
              </p>
            </div>
            <span className="text-[11px] font-medium text-ink-muted">
              Auto-sync
            </span>
          </div>

          {jobsLoading ? (
            <div className="space-y-2.5 p-5 sm:p-6">
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>
          ) : !jobsData?.items.length ? (
            <div className="px-5 py-8 text-center sm:px-6">
              <p className="text-xs font-medium text-ink">
                No background tasks recorded yet
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                Active and completed jobs will be listed here.
              </p>
            </div>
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
                    className="grid grid-cols-1 items-center gap-3 px-5 py-3.5 text-xs transition-colors hover:bg-canvas/55 sm:grid-cols-12 sm:px-6"
                  >
                    <div className="min-w-0 sm:col-span-6">
                      <p className="truncate font-medium text-ink">
                        {formatJobType(job.job_type)}
                      </p>
                      <p className="mt-0.5 text-[10px] text-ink-muted">
                        {job.finished_at_ist || job.created_at_ist}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 sm:col-span-4">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border/75">
                        <div
                          style={{ width: `${job.progress_pct}%` }}
                          className={`h-full rounded-full transition-[width] duration-300 ${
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
                      <span className="w-9 text-right text-[11px] tabular-nums text-ink-muted">
                        {job.progress_pct}%
                      </span>
                    </div>

                    <div className="flex sm:col-span-2 sm:justify-end">
                      <Badge variant={meta.variant} size="sm" dot>
                        {meta.label}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Collapsible Permissions Audit Drawer */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <button
          type="button"
          onClick={() => setShowPermissions((prev) => !prev)}
          aria-expanded={showPermissions}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-canvas/55 sm:px-6 cursor-pointer"
        >
          <div>
            <p className="text-xs font-semibold tracking-[-0.01em] text-ink">
              Assigned permission keys
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Reference list showing exact access granted to this account.
            </p>
          </div>
          <ChevronDown
            strokeWidth={1.5}
            className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 ${
              showPermissions ? "rotate-180 text-ink" : ""
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {showPermissions && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_SLEEK }}
              className="overflow-hidden border-t border-border/80"
            >
              <div className="flex flex-wrap gap-1.5 p-5 sm:px-6">
                {user.effective_permissions.map((perm) => (
                  <span
                    key={perm}
                    className="rounded-md border border-border bg-canvas px-2 py-1 font-mono text-[10px] text-ink-muted transition-colors hover:border-ink/25 hover:text-ink"
                  >
                    {perm}
                  </span>
                ))}
              </div>
              <div className="flex justify-end border-t border-border/60 px-5 py-2.5 sm:px-6">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPermissions(false)}
                >
                  Collapse
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}