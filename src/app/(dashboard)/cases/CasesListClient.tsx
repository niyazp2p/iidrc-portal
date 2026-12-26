"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Folder,
  FolderKanban,
  Inbox,
  MailCheck,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  X,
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
import { useCasesList, useReviewQueue } from "@/hooks/useCases";
import {
  useCaseManagersList,
  useTeamMonitoring,
} from "@/hooks/useCaseManagers";
import { useClaimantOrgsList } from "@/hooks/usePlatformUsers";
import { bulkCasesApi } from "@/lib/api/bulkCases";
import { caseImportsApi } from "@/lib/api/caseImports";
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
import { getInitials } from "@/lib/navigation";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { NoticeChannel } from "@/types/caseImports";
import type { CaseManagerListItem } from "@/types/caseManagers";
import type { CaseListParams, CaseStatus } from "@/types/cases";

type ViewMode = "all" | "single" | "bulk";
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

function isBulkLinkedCase(item: object): boolean {
  const rec = item as {
    bulk_folder_id?: string | null;
    import_batch_id?: string | null;
  };
  return Boolean(rec.bulk_folder_id || rec.import_batch_id);
}

export function CasesListClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const hasRole = useAuthStore((s) => s.hasRole);

  const canCreate = hasPermission("cases:create");
  const canReview = hasPermission("cases:review");
  const canMonitor = hasPermission("staff:cm:monitor");
  const canReadManagers = hasPermission("staff:cm:read");
  const canManageOrgs = hasPermission("users:claimants:manage");
  const canReadFolders = hasAnyPermission(
    "imports:batch:read",
    "imports:folder:read:assigned"
  );
  const canImport = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:upload",
    "imports:batch:read:assigned"
  );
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
  const initialViewParam = searchParams.get("view");
  const initialView: ViewMode =
    initialFolderId || initialBatchId
      ? "all"
      : initialViewParam === "single" || initialViewParam === "bulk"
        ? initialViewParam
        : "all";

  const [viewMode, setViewMode] = useState<ViewMode>(initialView);
  const [tab, setTab] = useState<TabId>(initialTab);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch.trim());
  const [folderSearch, setFolderSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(
    Boolean(initialOrgId || initialUnassigned)
  );

  const [category, setCategory] = useState("");
  const [stage, setStage] = useState("");
  const [orgId, setOrgId] = useState(initialOrgId);
  const [folderId, setFolderId] = useState(initialFolderId);
  const [batchId, setBatchId] = useState(initialBatchId);
  const [unassignedOnly, setUnassignedOnly] = useState(initialUnassigned);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);

  const prevUrlKeyRef = useRef(urlKey);

  // Bulk selection & actions state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Bulk assign CM modal (searchable picker, no raw UUID required)
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [cmManualMode, setCmManualMode] = useState(false);
  const [cmSearch, setCmSearch] = useState("");
  const [debouncedCmSearch, setDebouncedCmSearch] = useState("");
  const [bulkCmId, setBulkCmId] = useState("");
  const [selectedCm, setSelectedCm] = useState<CaseManagerListItem | null>(
    null
  );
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
    if (nextFolderId || nextBatchId) {
      setViewMode("all");
    }
    if (nextOrgId || nextUnassigned) {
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

  useEffect(() => {
    if (!bulkAssignOpen || cmManualMode || !canReadManagers) return;
    const t = setTimeout(() => setDebouncedCmSearch(cmSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [cmSearch, bulkAssignOpen, cmManualMode, canReadManagers]);

  // KPI & Directory Queries
  const reviewQueueQuery = useReviewQueue({ limit: 1, offset: 0 }, canReview);
  const monitoringQuery = useTeamMonitoring(canMonitor);

  const foldersQuery = useQuery({
    queryKey: ["case-imports", "folders", "cases-hub"],
    queryFn: () => caseImportsApi.listFolders({ limit: 100, offset: 0 }),
    enabled: canReadFolders,
    staleTime: 60_000,
  });

  const cmListQuery = useCaseManagersList(
    {
      status: "ACTIVE",
      search: debouncedCmSearch || undefined,
      limit: 50,
      offset: 0,
    },
    bulkAssignOpen && canReadManagers && !cmManualMode
  );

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

  const folders = foldersQuery.data?.items ?? [];
  const foldersTotal = foldersQuery.data?.total ?? 0;

  const activeFolder = useMemo(() => {
    if (!folderId) return null;
    return folders.find((f) => f.id === folderId) ?? null;
  }, [folders, folderId]);

  const filteredFolders = useMemo(() => {
    const q = folderSearch.trim().toLowerCase();
    if (!q) return folders;
    return folders.filter((f) => {
      const hay = `${f.folder_code} ${f.name} ${f.client_org_name ?? ""} ${f.client_org_code ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [folders, folderSearch]);

  const queryParams = useMemo<CaseListParams>(() => {
    const p: CaseListParams = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    };

    if (debouncedSearch) p.search = debouncedSearch;
    if (category) p.dispute_category = category;
    if (stage !== "") p.stage = Number(stage);
    if (orgId.trim() && isValidUuid(orgId)) p.claimant_org_id = orgId.trim();
    if (folderId.trim() && isValidUuid(folderId))
      p.bulk_folder_id = folderId.trim();
    if (batchId.trim() && isValidUuid(batchId))
      p.import_batch_id = batchId.trim();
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

  const { data, isLoading, isFetching, error, refetch } = useCasesList(
    queryParams,
    viewMode !== "bulk"
  );

  const rawItems = data?.items ?? [];
  const items =
    viewMode === "single"
      ? rawItems.filter((item) => !isBulkLinkedCase(item))
      : rawItems;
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

  function openBulkAssignModal() {
    setCmManualMode(!canReadManagers);
    setCmSearch("");
    setDebouncedCmSearch("");
    setBulkCmId("");
    setSelectedCm(null);
    setBulkCmRole("PRIMARY");
    setBulkCmReason("");
    setBulkAssignOpen(true);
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
      const res = await bulkCasesApi.bulkAssignManager({
        case_ids: selectedIds,
        manager_id: bulkCmId.trim(),
        assignment_role: bulkCmRole,
        reason: bulkCmReason.trim(),
      });
      const summary =
        res.message ??
        `Assigned ${res.updated_count ?? selectedIds.length} case(s) (${res.skipped_count} skipped).`;
      setBulkResult(summary);
      setSelectedIds([]);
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
      setBulkResult(baseMsg);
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
    unassignedOnly ? "1" : "",
    fromDate,
    toDate,
  ].filter(Boolean).length;

  function clearFolderScope() {
    setFolderId("");
    setBatchId("");
    setPage(0);
    if (urlKey) {
      prevUrlKeyRef.current = "";
      router.replace("/cases");
    }
  }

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

  const useOrgDropdown = canManageOrgs && !orgsError && orgOptions.length > 0;
  const cmManagers = cmListQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      {/* Header with Clear Separation: Single Case vs Bulk Import */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">
            Cases
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Manage individual dispute dockets separately from bulk-imported
            portfolio folders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExportCsv && viewMode !== "bulk" && (
            <Button
              variant="secondary"
              size="sm"
              loading={exportingCsv}
              loadingText="Exporting…"
              onClick={() => void handleExportCsv()}
            >
              <Download strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>
                {selectedIds.length > 0
                  ? `Export (${selectedIds.length})`
                  : "Export CSV"}
              </span>
            </Button>
          )}
          {canReview && (
            <Link href="/cases/review-queue">
              <Button variant="secondary" size="sm">
                <Inbox strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
                <span>Review queue</span>
              </Button>
            </Link>
          )}
          {canImport && (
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
          {(canCreate || canReview) && (
            <Link href="/cases/new">
              <Button size="sm">
                <Plus strokeWidth={1.75} className="h-3.5 w-3.5" />
                <span>New single case</span>
              </Button>
            </Link>
          )}
        </div>
      </section>

      {/* Live Interconnected KPI Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setViewMode("all");
            setTab("all");
            setUnassignedOnly(false);
            setPage(0);
          }}
          className="bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer"
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Cases in view
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {total.toLocaleString("en-IN")}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Matching current filters
          </p>
        </button>

        {canReview ? (
          <Link
            href="/cases/review-queue"
            className="group bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Review queue
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {reviewQueueQuery.data?.total ?? 0}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-gold-hover group-hover:text-ink">
              <span>Awaiting decision</span>
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </p>
          </Link>
        ) : (
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Review queue
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink-muted">
              —
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Staff reviewers</p>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setViewMode("all");
            setTab("active");
            setUnassignedOnly(true);
            setFiltersOpen(true);
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            unassignedOnly && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Unassigned active
          </p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
              (monitoringQuery.data?.unassigned_registered_cases ?? 0) > 0
                ? "text-amber-700"
                : "text-ink"
            )}
          >
            {canMonitor
              ? (monitoringQuery.data?.unassigned_registered_cases ?? 0)
              : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Click to filter unassigned
          </p>
        </button>

        {canReadFolders ? (
          <button
            type="button"
            onClick={() => setViewMode("bulk")}
            className={cn(
              "group bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
              viewMode === "bulk" && "bg-gold-soft/35"
            )}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Bulk folders
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {foldersTotal}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-gold-hover group-hover:text-ink">
              <span>Browse by folder</span>
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </p>
          </button>
        ) : (
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Bulk folders
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink-muted">
              —
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Assigned access</p>
          </div>
        )}
      </section>

      {/* Top-Level Mode Switcher: All | Single Cases | Bulk Folders */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Case view mode"
          className="inline-flex rounded-full border border-border bg-surface p-1 text-xs font-semibold shadow-soft"
        >
          {(
            [
              { id: "all", label: "All cases", icon: Briefcase },
              { id: "single", label: "Single cases", icon: Briefcase },
              ...(canReadFolders
                ? [
                    {
                      id: "bulk" as const,
                      label: `Bulk folders (${foldersTotal})`,
                      icon: FolderKanban,
                    },
                  ]
                : []),
            ] as const
          ).map((m) => {
            const active = viewMode === m.id;
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setViewMode(m.id);
                  setSelectedIds([]);
                }}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition-colors cursor-pointer",
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="cases-viewmode-pill"
                    transition={{ duration: 0.2, ease: EASE_SLEEK }}
                    className="absolute inset-0 rounded-full border border-gold/40 bg-gold-soft"
                  />
                )}
                <Icon
                  strokeWidth={1.65}
                  className={cn(
                    "relative z-10 h-3.5 w-3.5",
                    active ? "text-gold-hover" : "text-ink-muted"
                  )}
                />
                <span className="relative z-10">{m.label}</span>
              </button>
            );
          })}
        </div>

        {viewMode === "single" && (
          <span className="text-[11px] text-ink-muted">
            Showing standalone cases on this page (excluding bulk-imported
            folders).
          </span>
        )}
      </div>

      {/* Active Folder / Batch Scope Banner */}
      {(folderId || batchId) && viewMode !== "bulk" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold-soft/45 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Folder strokeWidth={1.65} className="h-4 w-4 text-gold-hover" />
            <span className="font-semibold text-ink">
              {activeFolder
                ? `Folder: ${activeFolder.folder_code} — ${activeFolder.name}`
                : folderId
                  ? "Filtered by bulk folder"
                  : "Filtered by import batch"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {folderId && (
              <Link
                href={`/imports/folders/${folderId}`}
                className="font-semibold text-gold-hover underline underline-offset-4 hover:text-ink"
              >
                Open folder workspace
              </Link>
            )}
            <button
              type="button"
              onClick={clearFolderScope}
              className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-gold/50 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Bulk Folders View (Folder-Like Grid) */}
      {viewMode === "bulk" ? (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                strokeWidth={1.6}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={folderSearch}
                onChange={(e) => setFolderSearch(e.target.value)}
                placeholder="Search folder name, code, or org…"
                className="h-9 w-full rounded-full border border-border bg-canvas pl-8.5 pr-8 text-xs text-ink placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface"
              />
              {folderSearch && (
                <button
                  type="button"
                  onClick={() => setFolderSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
                >
                  <X strokeWidth={1.75} className="h-3 w-3" />
                </button>
              )}
            </div>

            {canImport && (
              <Link href="/imports">
                <Button size="sm" variant="secondary">
                  <FileSpreadsheet
                    strokeWidth={1.6}
                    className="h-3.5 w-3.5 text-gold-hover"
                  />
                  <span>Manage bulk imports</span>
                </Button>
              </Link>
            )}
          </div>

          {foldersQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-40 w-full rounded-2xl" />
              ))}
            </div>
          ) : foldersQuery.error ? (
            <div className="p-5">
              <AlertBanner
                variant="error"
                title="Could not load bulk folders"
                message={parseApiError(foldersQuery.error).message}
              />
            </div>
          ) : filteredFolders.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
                <FolderKanban strokeWidth={1.5} className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">
                No bulk case folders found
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {folderSearch
                  ? "Try clearing your search keyword."
                  : "Folders are created automatically when a bulk import batch is confirmed."}
              </p>
              {canImport && !folderSearch && (
                <div className="mt-5">
                  <Link href="/imports">
                    <Button size="sm">Go to Bulk Import</Button>
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredFolders.map((f) => (
                <div
                  key={f.id}
                  className="group flex flex-col justify-between rounded-2xl border border-border bg-canvas/55 p-4 transition-all hover:border-gold/55 hover:bg-surface hover:shadow-soft"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold-soft text-gold-hover">
                        <Folder strokeWidth={1.65} className="h-5 w-5" />
                      </div>
                      <Badge variant="neutral" size="sm">
                        <span className="font-mono">{f.folder_code}</span>
                      </Badge>
                    </div>

                    <Link
                      href={`/imports/folders/${f.id}`}
                      className="mt-3 block text-sm font-semibold text-ink transition-colors group-hover:text-gold-hover"
                    >
                      {f.name}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {f.client_org_name ?? "Organization"}
                      {f.client_org_code ? ` (${f.client_org_code})` : ""}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2 text-[11px] tabular-nums text-ink-muted">
                      <span className="rounded-md border border-border bg-surface px-2 py-0.5 font-semibold text-ink">
                        {f.case_count}{" "}
                        {f.case_count === 1 ? "case" : "cases"}
                      </span>
                      <span className="rounded-md border border-border bg-surface px-2 py-0.5">
                        {f.batch_count}{" "}
                        {f.batch_count === 1 ? "batch" : "batches"}
                      </span>
                    </div>

                    <div className="mt-3 space-y-0.5 text-[11px] text-ink-muted">
                      <p className="truncate">
                        CM:{" "}
                        <span className="font-medium text-ink">
                          {f.assigned_case_manager?.full_name ?? "Unassigned"}
                        </span>
                      </p>
                      <p className="truncate">
                        Arbitrator:{" "}
                        <span className="font-medium text-ink">
                          {f.assigned_arbitrator?.full_name ?? "Unassigned"}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-border/80 pt-3">
                    <Link
                      href={`/imports/folders/${f.id}`}
                      className="flex-1"
                    >
                      <Button variant="secondary" size="sm" className="w-full">
                        Open folder
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFolderId(f.id);
                        setViewMode("all");
                        setPage(0);
                      }}
                    >
                      View cases
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Selection Action Bar */}
          {selectedIds.length > 0 && isStaff && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold-soft/70 px-4 py-3 text-xs">
              <span className="font-semibold tabular-nums text-ink">
                {selectedIds.length} case(s) selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {canBulkAssign && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={openBulkAssignModal}
                  >
                    <UserPlus strokeWidth={1.6} className="h-3.5 w-3.5" />
                    <span>Assign CM</span>
                  </Button>
                )}
                {canBulkAdvance && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setBulkAdvanceOpen(true)}
                  >
                    <Play strokeWidth={1.6} className="h-3.5 w-3.5" />
                    <span>Advance stage</span>
                  </Button>
                )}
                {canBulkNotices && (
                  <Button size="sm" onClick={() => setBulkNoticeOpen(true)}>
                    <MailCheck strokeWidth={1.6} className="h-3.5 w-3.5" />
                    <span>Queue notices</span>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2 font-medium text-ink-muted hover:text-ink cursor-pointer"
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

          {/* Main Cases Table Card */}
          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
            <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
              <div
                role="tablist"
                aria-label="Filter cases by status"
                className="flex items-center gap-1 overflow-x-auto pb-0.5 lg:pb-0"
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
                          layoutId="cases-tab-pill"
                          transition={{ duration: 0.22, ease: EASE_SLEEK }}
                          className="absolute inset-0 rounded-full border border-gold/35 bg-gold-soft"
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
                    strokeWidth={1.6}
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                  />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Case no, Loan ID, or title…"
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
                  <SlidersHorizontal strokeWidth={1.6} className="h-3.5 w-3.5" />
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
                  transition={{ duration: 0.2, ease: EASE_SLEEK }}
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
                      <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                        Organization
                      </label>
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
                          placeholder="Organization ID"
                          className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 font-mono text-[11px] text-ink outline-none focus:border-gold"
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
                      <RotateCcw strokeWidth={1.6} className="h-3.5 w-3.5" />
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
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
                  <Briefcase strokeWidth={1.5} className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink">
                  No cases found
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {activeFilterCount > 0 ||
                  debouncedSearch ||
                  tab !== "all" ||
                  viewMode === "single"
                    ? "Try clearing your filters or switching to All cases."
                    : "Create your first single case or run a bulk import to get started."}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {(activeFilterCount > 0 ||
                    debouncedSearch ||
                    tab !== "all" ||
                    viewMode === "single") && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setViewMode("all");
                        resetFilters(true);
                      }}
                    >
                      Show all cases
                    </Button>
                  )}
                  {(canCreate || canReview) && (
                    <Link href="/cases/new">
                      <Button size="sm">New single case</Button>
                    </Link>
                  )}
                </div>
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
                        const isBulk = isBulkLinkedCase(item);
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
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-semibold text-ink">
                                    {item.case_no ?? "Draft"}
                                  </span>
                                  {item.loan_id && (
                                    <span className="rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                      {item.loan_id}
                                    </span>
                                  )}
                                  {isBulk && (
                                    <Badge variant="gold" size="sm">
                                      Bulk
                                    </Badge>
                                  )}
                                </div>
                                <p className="mt-0.5 truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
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
                            <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-ink-muted">
                              {String(item.current_stage).padStart(2, "0")} / 11
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                              {formatCurrency(item.claim_amount, item.currency)}
                            </td>
                            <td className="px-4 py-3.5">
                              {item.primary_manager_staff_code ? (
                                <span className="font-mono text-[11px] font-medium text-ink">
                                  {item.primary_manager_staff_code}
                                </span>
                              ) : (
                                <span className="text-[11px] text-ink-muted/75">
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
                                <ArrowUpRight strokeWidth={1.6} className="h-4 w-4" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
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
                              <p className="mt-0.5 truncate text-sm font-semibold text-ink">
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
                            <span className="font-semibold text-ink">
                              {formatCurrency(item.claim_amount, item.currency)}
                            </span>
                            <span>·</span>
                            <span>
                              Stage {String(item.current_stage).padStart(2, "0")}
                            </span>
                            <span>·</span>
                            <span>{formatISTDate(item.created_at)}</span>
                          </div>
                        </Link>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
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
        </>
      )}

      {/* Bulk Assign Case Manager Modal (Searchable Picker) */}
      <Modal
        open={bulkAssignOpen}
        onClose={() => {
          if (!bulkAssignBusy) setBulkAssignOpen(false);
        }}
        title="Bulk assign Case Manager"
        subtitle={`Applies to ${selectedIds.length} selected case(s).`}
        size="md"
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
              disabled={!isValidUuid(bulkCmId) || bulkCmReason.trim().length < 3}
              onClick={() => void submitBulkAssign()}
            >
              Assign all
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          {selectedCm && !cmManualMode ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">Selected manager</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCm(null);
                    setBulkCmId("");
                  }}
                  className="font-medium text-gold-hover underline underline-offset-4 hover:text-ink cursor-pointer"
                >
                  Change
                </button>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-gold/45 bg-gold-soft/45 p-3">
                <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10.5px] font-semibold text-white">
                  {getInitials(selectedCm.full_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">
                    {selectedCm.full_name}
                  </p>
                  <p className="truncate font-mono text-[10.5px] text-ink-muted">
                    {selectedCm.staff_code} · Load {selectedCm.total_active}/
                    {selectedCm.max_active_cases}
                  </p>
                </div>
                <UserCheck className="h-4 w-4 text-gold-hover" />
              </div>
            </div>
          ) : !cmManualMode && canReadManagers ? (
            <div className="space-y-2">
              <span className="block font-semibold text-ink">
                Select Case Manager <span className="text-gold">*</span>
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={cmSearch}
                  onChange={(e) => setCmSearch(e.target.value)}
                  placeholder="Search by name, staff ID, or team…"
                  className="h-10 w-full rounded-xl border border-border bg-canvas pl-8.5 pr-3 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
                />
              </div>
              <div
                data-lenis-prevent
                className="max-h-[200px] divide-y divide-border/80 overflow-y-auto rounded-xl border border-border bg-canvas/40"
              >
                {cmListQuery.isLoading ? (
                  <div className="space-y-2 p-2.5">
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="h-10 w-full rounded-lg" />
                  </div>
                ) : cmListQuery.error ? (
                  <div className="p-4 text-center text-ink-muted">
                    Could not load managers.{" "}
                    <button
                      type="button"
                      onClick={() => setCmManualMode(true)}
                      className="font-semibold text-ink underline cursor-pointer"
                    >
                      Enter ID manually
                    </button>
                  </div>
                ) : cmManagers.length === 0 ? (
                  <div className="p-4 text-center text-ink-muted">
                    No active managers found.
                  </div>
                ) : (
                  cmManagers.map((cm) => (
                    <button
                      key={cm.user_id}
                      type="button"
                      onClick={() => {
                        setSelectedCm(cm);
                        setBulkCmId(cm.user_id);
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-surface cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
                          {cm.full_name}
                        </p>
                        <p className="truncate font-mono text-[10px] text-ink-muted">
                          {cm.staff_code}
                        </p>
                      </div>
                      <span className="shrink-0 tabular-nums text-[10.5px] text-ink-muted">
                        {cm.total_active}/{cm.max_active_cases}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {canReadManagers && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCmManualMode(false)}
                    className="font-medium text-gold-hover underline cursor-pointer"
                  >
                    Back to manager directory
                  </button>
                </div>
              )}
              <Input
                label="Case Manager account ID"
                placeholder="Paste active Case Manager ID"
                value={bulkCmId}
                onChange={(e) => setBulkCmId(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-semibold text-ink">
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
            required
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