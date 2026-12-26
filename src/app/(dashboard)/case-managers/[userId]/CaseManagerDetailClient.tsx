"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Mail,
  Pencil,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { CapacityBar } from "@/components/case-managers/CapacityBar";
import { CaseManagerFormDrawer } from "@/components/case-managers/CaseManagerFormDrawer";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { ManagerAssignmentModal } from "@/components/cases/ManagerAssignmentModal";
import {
  useCaseManagerCases,
  useCaseManagerDetail,
  useInvalidateCaseManagers,
} from "@/hooks/useCaseManagers";
import { caseManagersApi } from "@/lib/api/caseManagers";
import { parseApiError } from "@/lib/api/errors";
import { ASSIGNMENT_ROLE_LABELS, formatCurrency } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { getInitials } from "@/lib/navigation";
import { cn, formatIST, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { AssignmentRole, CaseStatus } from "@/types/cases";

type DetailTab = "active" | "history" | "profile";
const PAGE_SIZE = 15;
const UNASSIGNED_CASES_HREF = "/cases?tab=active&unassigned=1";

function CopyChip({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label}
      className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-surface px-1.5 text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
    >
      {copied ? (
        <Check strokeWidth={1.9} className="h-2.5 w-2.5 text-emerald-600" />
      ) : (
        <Copy strokeWidth={1.55} className="h-2.5 w-2.5" />
      )}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function CaseManagerDetailClient({ userId }: { userId: string }) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canRead = hasPermission("staff:cm:read");
  const canUpdate = hasPermission("staff:cm:update");
  const canMonitor = hasPermission("staff:cm:monitor");
  const canAssignManager = hasPermission("cases:assign:manager");
  const canReadAllCases = hasPermission("cases:read:all");
  const invalidateCaseManagers = useInvalidateCaseManagers();

  const [tab, setTab] = useState<DetailTab>("active");
  const [activePage, setActivePage] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [reassignCaseId, setReassignCaseId] = useState<string | null>(null);
  const [showTechId, setShowTechId] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [reassignmentBanner, setReassignmentBanner] = useState<string | null>(
    null
  );

  const {
    data: cm,
    isLoading,
    error,
    refetch,
  } = useCaseManagerDetail(userId, canRead);

  const currentPage = tab === "active" ? activePage : historyPage;
  const casesQuery = useCaseManagerCases(
    userId,
    {
      active_only: tab === "active",
      limit: PAGE_SIZE,
      offset: currentPage * PAGE_SIZE,
    },
    canRead && Boolean(cm) && (tab === "active" || tab === "history")
  );

  if (!canRead) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to view Case Manager profiles.
        </p>
        <Link href="/dashboard" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to overview
          </Button>
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-44 w-full rounded-2xl border border-border" />
        <Skeleton className="h-72 w-full rounded-2xl border border-border" />
      </div>
    );
  }

  if (error || !cm) {
    const apiErr = error ? parseApiError(error) : null;
    return (
      <div className="space-y-4">
        <Link
          href="/case-managers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to case managers</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Case Manager unavailable"
          message={apiErr?.message ?? "This coordinator record could not be found."}
          requestId={apiErr && apiErr.status >= 500 ? apiErr.requestId : null}
          action={
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-semibold underline cursor-pointer"
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }

  async function handleToggleAvailability() {
    if (!cm || !canUpdate) return;
    setTogglingAvailability(true);
    try {
      const next = !cm.is_available_for_assignment;
      await caseManagersApi.update(cm.user_id, {
        is_available_for_assignment: next,
        reason: next
          ? "Marked available for new case assignments"
          : "Marked temporarily unavailable for new assignments",
      });
      invalidateCaseManagers(cm.user_id);
      toast.success(
        next ? "Marked available for new cases." : "Marked unavailable."
      );
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setTogglingAvailability(false);
    }
  }

  const caseItems = casesQuery.data?.items ?? [];
  const totalCases = casesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCases / PAGE_SIZE));
  const roleLine = [cm.designation, cm.department].filter(Boolean).join(" · ");

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/case-managers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
            <span>Back to case managers</span>
          </Link>

          {canMonitor && (
            <Link
              href="/case-managers/team"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-gold-hover"
            >
              <BarChart3 strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>Team workload</span>
            </Link>
          )}
        </div>

        {/* Profile Header Card */}
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="flex min-w-0 items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111214] text-sm font-semibold tracking-[0.02em] text-white">
                  {getInitials(cm.full_name)}
                </span>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="truncate text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">
                      {cm.full_name}
                    </h1>
                    <UserStatusBadge status={cm.status} />
                    <Badge
                      variant={
                        cm.is_available_for_assignment ? "gold" : "neutral"
                      }
                      size="sm"
                      dot
                    >
                      {cm.is_available_for_assignment
                        ? "Available"
                        : "Unavailable"}
                    </Badge>
                    {cm.staff_code && (
                      <Badge variant="neutral" size="sm">
                        <span className="font-mono">{cm.staff_code}</span>
                      </Badge>
                    )}
                    {cm.must_change_password && (
                      <Badge variant="info" size="sm">
                        Password reset pending
                      </Badge>
                    )}
                  </div>

                  {roleLine && (
                    <p className="text-xs font-medium text-ink-muted">
                      {roleLine}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                    {cm.email && (
                      <a
                        href={`mailto:${cm.email}`}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"
                      >
                        <Mail strokeWidth={1.55} className="h-3.5 w-3.5" />
                        <span>{cm.email}</span>
                      </a>
                    )}
                    {cm.phone && (
                      <a
                        href={`tel:${cm.phone}`}
                        className="inline-flex items-center gap-1.5 tabular-nums transition-colors hover:text-ink"
                      >
                        <Phone strokeWidth={1.55} className="h-3.5 w-3.5" />
                        <span>{cm.phone}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {cm.status === "ACTIVE" &&
                  cm.is_available_for_assignment &&
                  canReadAllCases && (
                    <Link href={UNASSIGNED_CASES_HREF}>
                      <Button variant="secondary" size="sm">
                        <Briefcase strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
                        <span>Unassigned cases</span>
                      </Button>
                    </Link>
                  )}
                {canUpdate && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={togglingAvailability}
                      loadingText="Updating…"
                      onClick={() => void handleToggleAvailability()}
                    >
                      {cm.is_available_for_assignment
                        ? "Pause assignments"
                        : "Mark available"}
                    </Button>
                    <Button size="sm" onClick={() => setEditOpen(true)}>
                      <Pencil strokeWidth={1.6} className="h-3.5 w-3.5" />
                      <span>Edit profile</span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 items-end gap-5 border-t border-border/80 pt-5 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <CapacityBar
                  totalActive={cm.total_active}
                  maxActive={cm.max_active_cases}
                  utilizationPct={cm.utilization_pct}
                  primaryCount={cm.primary_count}
                  coManagerCount={cm.co_manager_count}
                  pausedCount={cm.paused_count}
                  showBreakdown
                />
              </div>

              <dl className="grid grid-cols-2 gap-4 text-xs lg:col-span-5">
                <div>
                  <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                    Last sign-in
                  </dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-ink">
                    {cm.last_login_at ? formatISTDate(cm.last_login_at) : "Never"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                    Joined
                  </dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-ink">
                    {formatISTDate(cm.created_at)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </div>

      {/* Reassignment / Deactivation Warnings */}
      {reassignmentBanner && (
        <AlertBanner
          variant="warning"
          title="Reassignment required"
          message={reassignmentBanner}
          onDismiss={() => setReassignmentBanner(null)}
        />
      )}

      {!reassignmentBanner && cm.status !== "ACTIVE" && cm.total_active > 0 && (
        <AlertBanner
          variant="warning"
          title={`Account is ${cm.status.toLowerCase()} with active cases`}
          message={`${cm.total_active} active case${
            cm.total_active === 1 ? " is" : "s are"
          } still assigned to this coordinator. Use the Reassign button on each primary case below to hand off ownership.`}
        />
      )}

      {/* Tabs Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div
          role="tablist"
          aria-label="Case manager sections"
          className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 sm:px-6"
        >
          {(
            [
              { id: "active", label: `Active cases (${cm.total_active})` },
              { id: "history", label: "Assignment history" },
              { id: "profile", label: "Profile & notes" },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative shrink-0 px-3.5 py-3.5 text-xs font-semibold transition-colors cursor-pointer",
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                <span>{t.label}</span>
                {active && (
                  <motion.span
                    layoutId="case-manager-detail-tab-bar"
                    transition={{ duration: 0.22, ease: EASE_SLEEK }}
                    className="absolute inset-x-1 bottom-0 h-[2.5px] rounded-full bg-gold"
                  />
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {tab === "profile" ? (
            <motion.div
              key="cm-tab-profile"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_SLEEK }}
              className="grid grid-cols-1 gap-8 p-5 sm:p-6 lg:grid-cols-12"
            >
              <div className="space-y-6 lg:col-span-7">
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      Staff ID
                    </dt>
                    <dd className="mt-1 flex items-center gap-2 font-mono font-semibold text-ink">
                      <span>{cm.staff_code ?? "—"}</span>
                      {cm.staff_code && (
                        <CopyChip value={cm.staff_code} label="Copy staff ID" />
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      Work email
                    </dt>
                    <dd className="mt-1 flex items-center gap-2 font-medium text-ink">
                      <span className="truncate">{cm.email ?? "—"}</span>
                      {cm.email && (
                        <CopyChip value={cm.email} label="Copy work email" />
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      Mobile
                    </dt>
                    <dd className="mt-1 font-medium tabular-nums text-ink">
                      {cm.phone ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      Department
                    </dt>
                    <dd className="mt-1 font-medium text-ink">
                      {cm.department ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      Designation
                    </dt>
                    <dd className="mt-1 font-medium text-ink">
                      {cm.designation ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      Max active cases
                    </dt>
                    <dd className="mt-1 font-semibold tabular-nums text-ink">
                      {cm.max_active_cases}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      Last sign-in (IST)
                    </dt>
                    <dd className="mt-1 font-medium tabular-nums text-ink">
                      {cm.last_login_at
                        ? formatIST(cm.last_login_at)
                        : "No sign-in yet"}
                    </dd>
                  </div>
                </dl>

                {/* Collapsible Technical Reference (keeps raw UUID out of primary view) */}
                <div className="rounded-xl border border-border bg-canvas/50">
                  <button
                    type="button"
                    onClick={() => setShowTechId((v) => !v)}
                    aria-expanded={showTechId}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink cursor-pointer"
                  >
                    <span>Technical reference</span>
                    <ChevronDown
                      strokeWidth={1.7}
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-200",
                        showTechId && "rotate-180"
                      )}
                    />
                  </button>
                  {showTechId && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 px-4 py-2.5 text-[11px]">
                      <span className="min-w-0 truncate font-mono text-ink-muted">
                        Account ID: {cm.user_id}
                      </span>
                      <CopyChip value={cm.user_id} label="Copy account ID" />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6 border-t border-border/80 pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    Specializations
                  </h3>
                  {cm.specializations.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      No specialization tags added yet.
                    </p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {cm.specializations.map((spec) => (
                        <Badge key={spec} variant="gold" size="sm">
                          {spec}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    Internal notes
                  </h3>
                  <p className="mt-2 whitespace-pre-line rounded-xl border border-border bg-canvas/60 px-4 py-3 text-xs leading-relaxed text-ink">
                    {cm.notes ?? "No internal notes recorded for this coordinator."}
                  </p>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`cm-tab-${tab}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_SLEEK }}
            >
              {casesQuery.error && (
                <div className="p-5">
                  <AlertBanner
                    variant="error"
                    title="Could not load assigned cases"
                    message={parseApiError(casesQuery.error).message}
                  />
                </div>
              )}

              {casesQuery.isLoading ? (
                <div className="space-y-3 p-5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                  ))}
                </div>
              ) : caseItems.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
                    <Briefcase strokeWidth={1.5} className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-ink">
                    {tab === "active"
                      ? "No active cases assigned"
                      : "No assignment history yet"}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {tab === "active"
                      ? "Cases assigned to this coordinator will appear here."
                      : "Past and active case assignments will show up here."}
                  </p>
                  {tab === "active" &&
                    cm.status === "ACTIVE" &&
                    cm.is_available_for_assignment &&
                    canReadAllCases && (
                      <div className="mt-4">
                        <Link href={UNASSIGNED_CASES_HREF}>
                          <Button variant="secondary" size="sm">
                            Browse unassigned cases
                          </Button>
                        </Link>
                      </div>
                    )}
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div
                    data-lenis-prevent
                    className={cn(
                      "hidden overflow-x-auto md:block transition-opacity duration-150",
                      casesQuery.isFetching && "opacity-75"
                    )}
                  >
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          <th className="px-5 py-3">Case</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">Case status</th>
                          <th className="px-4 py-3">Stage</th>
                          <th className="px-4 py-3 text-right">Claim</th>
                          <th className="px-4 py-3">
                            {tab === "active" ? "Assigned" : "Period"}
                          </th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/80">
                        {caseItems.map((row) => {
                          const canReassignRow =
                            tab === "active" &&
                            canAssignManager &&
                            row.assignment_role === "PRIMARY" &&
                            (row.case_status === "REGISTERED" ||
                              row.case_status === "PAUSED");

                          return (
                            <tr
                              key={row.assignment_id}
                              className="group transition-colors hover:bg-canvas/70"
                            >
                              <td className="max-w-[260px] px-5 py-3.5">
                                <Link
                                  href={`/cases/${row.case_id}`}
                                  className="block min-w-0"
                                >
                                  <span className="font-mono text-[11px] font-semibold text-ink">
                                    {row.case_no ?? "Draft"}
                                  </span>
                                  <p className="mt-0.5 truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
                                    {row.title}
                                  </p>
                                </Link>
                              </td>
                              <td className="px-4 py-3.5">
                                <Badge
                                  variant={
                                    row.assignment_role === "PRIMARY"
                                      ? "gold"
                                      : "neutral"
                                  }
                                  size="sm"
                                >
                                  {ASSIGNMENT_ROLE_LABELS[
                                    row.assignment_role as AssignmentRole
                                  ] ?? row.assignment_role}
                                </Badge>
                              </td>
                              <td className="px-4 py-3.5">
                                <CaseStatusBadge
                                  status={row.case_status as CaseStatus}
                                  isPaused={row.is_sla_paused}
                                />
                              </td>
                              <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-ink-muted">
                                {String(row.current_stage).padStart(2, "0")} / 11
                              </td>
                              <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                                {formatCurrency(row.claim_amount, "INR")}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                                {tab === "active"
                                  ? formatISTDate(row.assigned_at)
                                  : row.unassigned_at
                                    ? `${formatISTDate(row.assigned_at)} – ${formatISTDate(row.unassigned_at)}`
                                    : `${formatISTDate(row.assigned_at)} (Active)`}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {canReassignRow && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReassignCaseId(row.case_id)
                                      }
                                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface px-2 text-[11px] font-medium text-ink transition-colors hover:border-gold/55 cursor-pointer"
                                    >
                                      <ArrowRightLeft className="h-3 w-3 text-gold-hover" />
                                      <span>Reassign</span>
                                    </button>
                                  )}
                                  <Link
                                    href={`/cases/${row.case_id}`}
                                    aria-label={`Open ${row.case_no ?? row.title}`}
                                    title="Open case"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-surface hover:text-gold-hover"
                                  >
                                    <ArrowUpRight
                                      strokeWidth={1.6}
                                      className="h-4 w-4"
                                    />
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List */}
                  <div className="divide-y divide-border md:hidden">
                    {caseItems.map((row) => (
                      <Link
                        key={row.assignment_id}
                        href={`/cases/${row.case_id}`}
                        className="block px-4 py-4 transition-colors active:bg-canvas"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] font-semibold text-ink">
                              {row.case_no ?? "Draft"}
                            </p>
                            <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                              {row.title}
                            </p>
                          </div>
                          <CaseStatusBadge
                            status={row.case_status as CaseStatus}
                            isPaused={row.is_sla_paused}
                          />
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-ink-muted">
                          <Badge
                            variant={
                              row.assignment_role === "PRIMARY"
                                ? "gold"
                                : "neutral"
                            }
                            size="sm"
                          >
                            {ASSIGNMENT_ROLE_LABELS[
                              row.assignment_role as AssignmentRole
                            ] ?? row.assignment_role}
                          </Badge>
                          <span>{formatCurrency(row.claim_amount, "INR")}</span>
                          <span>·</span>
                          <span>
                            Stage {String(row.current_stage).padStart(2, "0")}
                          </span>
                          <span>·</span>
                          <span>{formatISTDate(row.assigned_at)}</span>
                        </div>
                      </Link>
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/55 px-4 py-3 text-xs text-ink-muted sm:px-5">
                      <span className="tabular-nums">
                        Showing {currentPage * PAGE_SIZE + 1}–
                        {Math.min((currentPage + 1) * PAGE_SIZE, totalCases)} of{" "}
                        {totalCases}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={currentPage === 0}
                          onClick={() =>
                            tab === "active"
                              ? setActivePage((p) => Math.max(0, p - 1))
                              : setHistoryPage((p) => Math.max(0, p - 1))
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
                        >
                          <ChevronLeft
                            strokeWidth={1.6}
                            className="h-3.5 w-3.5"
                          />
                          <span>Prev</span>
                        </button>
                        <button
                          type="button"
                          disabled={currentPage + 1 >= totalPages}
                          onClick={() =>
                            tab === "active"
                              ? setActivePage((p) => p + 1)
                              : setHistoryPage((p) => p + 1)
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
                        >
                          <span>Next</span>
                          <ChevronRight
                            strokeWidth={1.6}
                            className="h-3.5 w-3.5"
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <CaseManagerFormDrawer
        open={editOpen}
        mode="edit"
        initial={cm}
        onClose={() => setEditOpen(false)}
        onUpdated={(res) => {
          if (res.active_cases_requiring_reassignment > 0) {
            setReassignmentBanner(res.message);
          } else {
            setReassignmentBanner(null);
          }
        }}
      />

      <ManagerAssignmentModal
        open={Boolean(reassignCaseId)}
        mode="reassign"
        caseId={reassignCaseId ?? ""}
        onClose={() => setReassignCaseId(null)}
        onSuccess={() => {
          invalidateCaseManagers(userId);
          toast.success("Case reassigned.");
        }}
      />
    </div>
  );
}