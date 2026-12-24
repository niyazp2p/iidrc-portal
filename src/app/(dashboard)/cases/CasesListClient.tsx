"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  MailCheck,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Checkbox,
  Input,
  Skeleton,
} from "@/components/ui";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { Modal } from "@/components/cases/Modal";
import { ReasonModal } from "@/components/cases/ReasonModal";
import { useCasesList } from "@/hooks/useCases";
import { useClaimantOrgsList } from "@/hooks/usePlatformUsers";
import { bulkCasesApi } from "@/lib/api/bulkCases";
import { parseApiError } from "@/lib/api/errors";
import {
  CASE_STAGE_LABELS,
  DISPUTE_CATEGORY_OPTIONS,
  formatCurrency,
  isValidUuid,
  toIstDayEndIso,
  toIstDayStartIso,
} from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { NoticeChannel } from "@/types/caseImports";
import type { CaseListParams, CaseStatus } from "@/types/cases";

type TabId = "all" | "active" | "review" | "paused" | "drafts" | "archived";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "review", label: "Review" },
  { id: "paused", label: "On Hold" },
  { id: "drafts", label: "Drafts" },
  { id: "archived", label: "Archived" },
];

const VALID_TAB_IDS = new Set<string>(TABS.map((t) => t.id));
const PAGE_SIZE = 20;

function parseTab(raw: string | null): TabId {
  return raw && VALID_TAB_IDS.has(raw) ? (raw as TabId) : "all";
}

function parseBoolParam(raw: string | null): boolean {
  return raw === "1" || raw === "true";
}

export function CasesListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasRole = useAuthStore((s) => s.hasRole);

  const canCreate = hasPermission("cases:create");
  const canReview = hasPermission("cases:review");
  const canManageOrgs = hasPermission("users:claimants:manage");
  const canExportCsv =
    hasPermission("cases:export:csv") || hasPermission("cases:read:all");
  const canBulkAssign = hasPermission("cases:assign:manager");
  const canBulkAdvance = hasPermission("workflow:stage:progress");
  const canBulkNotices = hasPermission("notices:bulk:send");
  const isStaff = hasRole("SUPER_ADMIN", "ADMIN", "CASE_MANAGER");

  const urlKey = searchParams.toString();
  const initialSearch = searchParams.get("search") ?? "";
  const initialOrgId = searchParams.get("orgId") ?? "";
  const initialFolderId = searchParams.get("folderId") ?? "";
  const initialBatchId = searchParams.get("batchId") ?? "";
  const initialUnassigned = parseBoolParam(searchParams.get("unassigned"));
  const initialTab = parseTab(searchParams.get("tab"));

  const [tab, setTab] = useState<TabId>(initialTab);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch.trim());
  const [filtersOpen, setFiltersOpen] = useState(
    Boolean(initialOrgId || initialFolderId || initialBatchId || initialUnassigned)
  );

  const [category, setCategory] = useState("");
  const [stage, setStage] = useState("");
  const [orgId, setOrgId] = useState(initialOrgId);
  const [folderId, setFolderId] = useState(initialFolderId);
  const [batchId, setBatchId] = useState(initialBatchId);
  const [orgManualMode, setOrgManualMode] = useState(false);
  const [unassignedOnly, setUnassignedOnly] = useState(initialUnassigned);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);

  const prevUrlKeyRef = useRef(urlKey);

  // Bulk selection & actions state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [bulkCmId, setBulkCmId] = useState("");
  const [bulkCmRole, setBulkCmRole] = useState<"PRIMARY" | "CO_MANAGER">(
    "PRIMARY"
  );
  const [bulkCmReason, setBulkCmReason] = useState("");
  const [bulkAssignBusy, setBulkAssignBusy] = useState(false);
  const [bulkAdvanceOpen, setBulkAdvanceOpen] = useState(false);
  const [bulkNoticeOpen, setBulkNoticeOpen] = useState(false);
  const [noticeTemplate, setNoticeTemplate] = useState("SEC_21_REMINDER");
  const [noticeChannels, setNoticeChannels] = useState<NoticeChannel[]>([
    "EMAIL",
  ]);
  const [bulkNoticeBusy, setBulkNoticeBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState<string | null>(null);

  useEffect(() => {
    if (urlKey === prevUrlKeyRef.current) return;
    prevUrlKeyRef.current = urlKey;

    const nextTab = parseTab(searchParams.get("tab"));
    const nextSearch = searchParams.get("search") ?? "";
    const nextOrgId = searchParams.get("orgId") ?? "";
    const nextFolderId = searchParams.get("folderId") ?? "";
    const nextBatchId = searchParams.get("batchId") ?? "";
    const nextUnassigned = parseBoolParam(searchParams.get("unassigned"));

    setTab(nextTab);
    setSearchInput(nextSearch);
    setDebouncedSearch(nextSearch.trim());
    setOrgId(nextOrgId);
    setFolderId(nextFolderId);
    setBatchId(nextBatchId);
    setUnassignedOnly(nextUnassigned);
    setSelectedIds([]);
    if (nextOrgId || nextFolderId || nextBatchId || nextUnassigned) {
      setFiltersOpen(true);
    }
    setPage(0);
  }, [urlKey, searchParams]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;
    const t = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, debouncedSearch]);

  const { data: orgsData, error: orgsError } = useClaimantOrgsList(
    { limit: 100, offset: 0 },
    canManageOrgs,
    5 * 60_000
  );

  const orgOptions = orgsData?.items ?? [];
  const orgMap = useMemo(() => {
    const map = new Map<string, { name: string; code: string }>();
    for (const org of orgOptions) {
      map.set(org.id, { name: org.name, code: org.code });
    }
    return map;
  }, [orgOptions]);

  const queryParams = useMemo<CaseListParams>(() => {
    const p: CaseListParams = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    };

    if (debouncedSearch) p.search = debouncedSearch;
    if (category) p.dispute_category = category;
    if (stage !== "") p.stage = Number(stage);
    if (orgId.trim() && isValidUuid(orgId)) p.claimant_org_id = orgId.trim();
    if (folderId.trim() && isValidUuid(folderId)) p.bulk_folder_id = folderId.trim();
    if (batchId.trim() && isValidUuid(batchId)) p.import_batch_id = batchId.trim();
    if (unassignedOnly) p.unassigned_only = true;
    if (fromDate) p.from_date = toIstDayStartIso(fromDate);
    if (toDate) p.to_date = toIstDayEndIso(toDate);

    if (tab === "active") {
      p.status = "REGISTERED" as CaseStatus;
      p.is_archived = false;
    } else if (tab === "review") {
      p.status = "SUBMITTED" as CaseStatus;
    } else if (tab === "paused") {
      p.is_paused = true;
    } else if (tab === "drafts") {
      p.status = "DRAFT" as CaseStatus;
    } else if (tab === "archived") {
      p.is_archived = true;
    }

    return p;
  }, [
    tab,
    debouncedSearch,
    category,
    stage,
    orgId,
    folderId,
    batchId,
    unassignedOnly,
    fromDate,
    toDate,
    page,
  ]);

  const { data, isLoading, isFetching, error, refetch } =
    useCasesList(queryParams);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const visibleIds = items.map((i) => i.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  function toggleRowSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleAllVisible() {
    setSelectedIds(
      allVisibleSelected
        ? selectedIds.filter((id) => !visibleIds.includes(id))
        : Array.from(new Set([...selectedIds, ...visibleIds]))
    );
  }

  async function handleExportCsv() {
    setExportingCsv(true);
    try {
      const blob = await bulkCasesApi.exportCsv({
        case_ids: selectedIds.length > 0 ? selectedIds : undefined,
        status: queryParams.status,
        claimant_org_id: queryParams.claimant_org_id,
        bulk_folder_id: queryParams.bulk_folder_id,
        import_batch_id: queryParams.import_batch_id,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `iidrc_cases_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Exported CSV.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setExportingCsv(false);
    }
  }

  async function submitBulkAssign() {
    setBulkAssignBusy(true);
    try {
      const trimmedReason = bulkCmReason.trim();
      const res = await bulkCasesApi.bulkAssignManager({
        case_ids: selectedIds,
        manager_id: bulkCmId.trim(),
        assignment_role: bulkCmRole,
        reason: trimmedReason,
      });
      const summary =
        res.message ??
        `Assigned ${res.updated_count ?? selectedIds.length} case(s) (${res.skipped_count} skipped).`;
      setBulkResult(summary);
      setSelectedIds([]);
      setBulkCmId("");
      setBulkCmReason("");
      setBulkAssignOpen(false);
      void refetch();
      if (res.skipped_count > 0) toast.warning(summary);
      else toast.success(summary);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBulkAssignBusy(false);
    }
  }

  async function submitBulkAdvance(reason: string) {
    const res = await bulkCasesApi.bulkStageAdvance({
      case_ids: selectedIds,
      reason,
    });
    const summary =
      res.message ??
      `Advanced ${res.advanced_count ?? selectedIds.length} case(s) (${res.skipped_count} skipped).`;
    setBulkResult(summary);
    setSelectedIds([]);
    void refetch();
    if (res.skipped_count > 0) toast.warning(summary);
    else toast.success(summary);
  }

  async function submitBulkNotices() {
    setBulkNoticeBusy(true);
    try {
      const templateCode = noticeTemplate.trim();
      const res = await bulkCasesApi.bulkNotices({
        case_ids: selectedIds,
        notice_type: templateCode,
        template_code: templateCode,
        channels: noticeChannels.length > 0 ? noticeChannels : ["EMAIL"],
        reason: `Bulk notice dispatch (${templateCode})`,
      });
      const baseMsg =
        res.message ??
        `Queued notices for ${res.queued_count ?? selectedIds.length} case(s).`;
      const summary = res.celery_task_id
        ? `${baseMsg} (Task: ${res.celery_task_id})`
        : baseMsg;
      setBulkResult(summary);
      setSelectedIds([]);
      setBulkNoticeOpen(false);
      toast.success(baseMsg);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBulkNoticeBusy(false);
    }
  }

  const activeFilterCount = [
    category,
    stage,
    orgId.trim() && isValidUuid(orgId) ? orgId : "",
    folderId.trim() && isValidUuid(folderId) ? folderId : "",
    batchId.trim() && isValidUuid(batchId) ? batchId : "",
    unassignedOnly ? "1" : "",
    fromDate,
    toDate,
  ].filter(Boolean).length;

  function resetFilters(resetTab = false) {
    setCategory("");
    setStage("");
    setOrgId("");
    setFolderId("");
    setBatchId("");
    setUnassignedOnly(false);
    setFromDate("");
    setToDate("");
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedIds([]);
    if (resetTab) setTab("all");
    setPage(0);

    if (urlKey) {
      prevUrlKeyRef.current = "";
      router.replace("/cases");
    }
  }

  const useOrgDropdown =
    canManageOrgs && !orgsError && !orgManualMode && orgOptions.length > 0;
  const selectedOrgOutsideCache = Boolean(
    orgId.trim() && isValidUuid(orgId) && !orgMap.has(orgId.trim())
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[26px]">
            Cases
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            {total === 1
              ? "1 record"
              : `${total.toLocaleString("en-IN")} records`}{" "}
            matching your access and current filters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExportCsv && (
            <Button
              variant="secondary"
              size="md"
              loading={exportingCsv}
              loadingText="Exporting…"
              onClick={() => void handleExportCsv()}
            >
              <Download strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
              <span>
                {selectedIds.length > 0
                  ? `Export CSV (${selectedIds.length})`
                  : "Export CSV"}
              </span>
            </Button>
          )}
          {canReview && (
            <Link href="/cases/review-queue">
              <Button variant="secondary" size="md">
                <Inbox strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
                <span>Review queue</span>
              </Button>
            </Link>
          )}
          {(canCreate || canReview) && (
            <Link href="/cases/new">
              <Button size="md">
                <Plus strokeWidth={1.7} className="h-4 w-4" />
                <span>New case</span>
              </Button>
            </Link>
          )}
        </div>
      </section>

      {selectedIds.length > 0 && isStaff && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-gold-soft/65 px-4 py-3 text-xs">
          <span className="font-medium tabular-nums text-ink">
            {selectedIds.length} case(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {canBulkAssign && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setBulkAssignOpen(true)}
              >
                <UserPlus strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Assign CM</span>
              </Button>
            )}
            {canBulkAdvance && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setBulkAdvanceOpen(true)}
              >
                <Play strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Advance stage</span>
              </Button>
            )}
            {canBulkNotices && (
              <Button size="sm" onClick={() => setBulkNoticeOpen(true)}>
                <MailCheck strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Queue notices</span>
              </Button>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 text-ink-muted hover:text-ink cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {bulkResult && (
        <AlertBanner
          variant="info"
          title="Bulk action summary"
          message={bulkResult}
          onDismiss={() => setBulkResult(null)}
        />
      )}

      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter cases by status"
            className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0"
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
                    "relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active ? "text-ink" : "text-ink-muted hover:text-ink"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="cases-tab-pill"
                      transition={{ duration: 0.22, ease: EASE_SLEEK }}
                      className="absolute inset-0 rounded-full border border-gold/30 bg-gold-soft"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-64">
              <Search
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Case no, Loan ID, or title"
                className="h-9 w-full rounded-full border border-border bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface"
              />
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors cursor-pointer",
                filtersOpen || activeFilterCount > 0
                  ? "border-gold/45 bg-gold-soft text-ink"
                  : "border-border bg-surface text-ink-muted hover:text-ink"
              )}
            >
              <SlidersHorizontal strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-semibold tabular-nums text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {filtersOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_SLEEK }}
              className="overflow-hidden border-b border-border bg-canvas/60"
            >
              <div className="grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setPage(0);
                    }}
                    className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-ink outline-none focus:border-gold"
                  >
                    <option value="">All categories</option>
                    {DISPUTE_CATEGORY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Stage
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => {
                      setStage(e.target.value);
                      setPage(0);
                    }}
                    className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-ink outline-none focus:border-gold"
                  >
                    <option value="">Any stage</option>
                    {Object.entries(CASE_STAGE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {k.padStart(2, "0")} · {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    From date (IST)
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      setPage(0);
                    }}
                    className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-ink outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    To date (IST)
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => {
                      setToDate(e.target.value);
                      setPage(0);
                    }}
                    className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-ink outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                    <label className="font-medium text-ink-muted">
                      Organization
                    </label>
                    {canManageOrgs && orgsData && orgsData.total > 100 && (
                      <button
                        type="button"
                        onClick={() => setOrgManualMode((prev) => !prev)}
                        className="text-[10px] font-medium text-gold-hover hover:underline cursor-pointer"
                      >
                        {orgManualMode ? "Dropdown" : "UUID"}
                      </button>
                    )}
                  </div>

                  {useOrgDropdown ? (
                    <select
                      aria-label="Filter by organization"
                      value={orgId}
                      onChange={(e) => {
                        setOrgId(e.target.value);
                        setPage(0);
                      }}
                      className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-ink outline-none focus:border-gold"
                    >
                      <option value="">All organizations</option>
                      {selectedOrgOutsideCache && (
                        <option value={orgId.trim()}>
                          Org ({orgId.trim().slice(0, 8)}…)
                        </option>
                      )}
                      {orgOptions.map((org) => (
                        <option key={org.id} value={org.id}>
                          {org.name} ({org.code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={orgId}
                      onChange={(e) => {
                        setOrgId(e.target.value);
                        setPage(0);
                      }}
                      placeholder="Optional UUID"
                      className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 font-mono text-[11px] text-ink placeholder:text-ink-muted/55 outline-none focus:border-gold"
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-4 py-2.5 sm:px-5">
                <Checkbox
                  checked={unassignedOnly}
                  onChange={(e) => {
                    setUnassignedOnly(e.target.checked);
                    setPage(0);
                  }}
                  label="Show unassigned cases only"
                />

                <button
                  type="button"
                  onClick={() => resetFilters(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink cursor-pointer"
                >
                  <RotateCcw strokeWidth={1.5} className="h-3.5 w-3.5" />
                  <span>Reset filters</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load cases"
              message={
                error instanceof Error ? error.message : "Please try again."
              }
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
              <Skeleton key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-ink">No cases found</p>
            <p className="mt-1 text-xs text-ink-muted">
              {activeFilterCount > 0 || debouncedSearch || tab !== "all"
                ? "Try clearing your filters or searching with a different keyword."
                : "Create your first draft or register a case to get started."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {(activeFilterCount > 0 || debouncedSearch || tab !== "all") && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => resetFilters(true)}
                >
                  Clear filters
                </Button>
              )}
              {(canCreate || canReview) && (
                <Link href="/cases/new">
                  <Button size="sm">New case</Button>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            <div
              className={cn(
                "hidden overflow-x-auto md:block transition-opacity duration-150",
                isFetching && "opacity-75"
              )}
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    {isStaff && (
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleAllVisible}
                          aria-label="Select all visible cases"
                          className="h-3.5 w-3.5 rounded border-border accent-gold cursor-pointer"
                        />
                      </th>
                    )}
                    <th className="px-5 py-3">Case</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3 text-right">Claim Amount</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-5 py-3 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {items.map((item) => {
                    const org = item.claimant_org_id
                      ? orgMap.get(item.claimant_org_id)
                      : undefined;
                    const isSelected = selectedIds.includes(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={cn(
                          "group transition-colors hover:bg-canvas/70",
                          isSelected && "bg-gold-soft/25"
                        )}
                      >
                        {isStaff && (
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRowSelection(item.id)}
                              aria-label={`Select ${item.case_no ?? item.title}`}
                              className="h-3.5 w-3.5 rounded border-border accent-gold cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="max-w-[300px] px-5 py-3.5">
                          <Link
                            href={`/cases/${item.id}`}
                            className="block min-w-0"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-ink">
                                {item.case_no ?? "Draft"}
                              </span>
                              {item.loan_id && (
                                <span className="rounded border border-border/80 bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                  {item.loan_id}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs font-medium text-ink transition-colors group-hover:text-gold-hover">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-ink-muted">
                              {org
                                ? `${item.dispute_category} · ${org.name}`
                                : item.dispute_category}
                            </p>
                          </Link>
                        </td>
                        <td className="px-4 py-3.5">
                          <CaseStatusBadge
                            status={item.status}
                            isPaused={item.is_sla_paused}
                          />
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-ink-muted">
                          {String(item.current_stage).padStart(2, "0")} / 11
                        </td>
                        <td className="px-4 py-3.5 text-right font-medium tabular-nums text-ink">
                          {formatCurrency(item.claim_amount, item.currency)}
                        </td>
                        <td className="px-4 py-3.5">
                          {item.primary_manager_staff_code ? (
                            <span className="font-mono text-[11px] text-ink">
                              {item.primary_manager_staff_code}
                            </span>
                          ) : (
                            <span className="text-[11px] text-ink-muted/70">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                          {formatISTDate(item.created_at)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            href={`/cases/${item.id}`}
                            aria-label={`Open ${item.case_no ?? item.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-surface hover:text-gold-hover"
                          >
                            <ArrowUpRight strokeWidth={1.5} className="h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {items.map((item) => {
                const org = item.claimant_org_id
                  ? orgMap.get(item.claimant_org_id)
                  : undefined;
                const isSelected = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "flex items-start gap-3 px-4 py-4",
                      isSelected && "bg-gold-soft/25"
                    )}
                  >
                    {isStaff && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRowSelection(item.id)}
                        aria-label={`Select ${item.case_no ?? item.title}`}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-gold cursor-pointer"
                      />
                    )}
                    <Link
                      href={`/cases/${item.id}`}
                      className="block min-w-0 flex-1 transition-colors active:bg-canvas"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-semibold text-ink">
                            {item.case_no ?? "Draft"}
                          </p>
                          <p className="mt-0.5 truncate text-sm font-medium text-ink">
                            {item.title}
                          </p>
                          {org && (
                            <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                              {org.name} ({org.code})
                            </p>
                          )}
                        </div>
                        <CaseStatusBadge
                          status={item.status}
                          isPaused={item.is_sla_paused}
                        />
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-ink-muted">
                        <span>
                          {formatCurrency(item.claim_amount, item.currency)}
                        </span>
                        <span>·</span>
                        <span>
                          Stage {String(item.current_stage).padStart(2, "0")}
                        </span>
                        <span>·</span>
                        <span>{formatISTDate(item.created_at)}</span>
                        {item.primary_manager_staff_code && (
                          <Badge variant="neutral" size="sm">
                            <span className="font-mono">
                              {item.primary_manager_staff_code}
                            </span>
                          </Badge>
                        )}
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/50 px-4 py-3 text-xs text-ink-muted sm:px-5">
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
                  <ChevronLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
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
                  <ChevronRight strokeWidth={1.5} className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <Modal
        open={bulkAssignOpen}
        onClose={() => {
          if (!bulkAssignBusy) setBulkAssignOpen(false);
        }}
        title="Bulk assign Case Manager"
        subtitle={`Applies to ${selectedIds.length} selected case(s).`}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={bulkAssignBusy}
              onClick={() => setBulkAssignOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              loading={bulkAssignBusy}
              disabled={
                !isValidUuid(bulkCmId) || bulkCmReason.trim().length < 3
              }
              onClick={() => void submitBulkAssign()}
            >
              Assign all
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <Input
            label="Case Manager user ID (UUID)"
            placeholder="Paste active Case Manager UUID"
            value={bulkCmId}
            onChange={(e) => setBulkCmId(e.target.value)}
            className="font-mono text-xs"
          />
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Assignment role
            </label>
            <select
              value={bulkCmRole}
              onChange={(e) =>
                setBulkCmRole(e.target.value as "PRIMARY" | "CO_MANAGER")
              }
              className="h-11 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
            >
              <option value="PRIMARY">Primary Manager</option>
              <option value="CO_MANAGER">Co-Manager</option>
            </select>
          </div>
          <Input
            label="Reason"
            placeholder="e.g., Balancing workload across team"
            value={bulkCmReason}
            onChange={(e) => setBulkCmReason(e.target.value)}
          />
        </div>
      </Modal>

      <ReasonModal
        open={bulkAdvanceOpen}
        onClose={() => setBulkAdvanceOpen(false)}
        title="Bulk advance stage"
        subtitle={`Increments stage by +1 on eligible cases (${selectedIds.length} selected).`}
        confirmLabel="Advance stages"
        minLength={3}
        maxLength={1000}
        onConfirm={submitBulkAdvance}
      />

      <Modal
        open={bulkNoticeOpen}
        onClose={() => {
          if (!bulkNoticeBusy) setBulkNoticeOpen(false);
        }}
        title="Queue bulk notices"
        subtitle={`Dispatches via Celery emails queue for ${selectedIds.length} case(s).`}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={bulkNoticeBusy}
              onClick={() => setBulkNoticeOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              loading={bulkNoticeBusy}
              disabled={noticeTemplate.trim().length < 2}
              onClick={() => void submitBulkNotices()}
            >
              Queue notices
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <Input
            label="Template code"
            value={noticeTemplate}
            onChange={(e) => setNoticeTemplate(e.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            {(["EMAIL", "SMS", "WHATSAPP"] as const).map((ch) => (
              <Checkbox
                key={ch}
                checked={noticeChannels.includes(ch)}
                label={ch}
                onChange={(e) =>
                  setNoticeChannels((prev) =>
                    e.target.checked
                      ? Array.from(new Set([...prev, ch]))
                      : prev.filter((x) => x !== ch)
                  )
                }
              />
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}