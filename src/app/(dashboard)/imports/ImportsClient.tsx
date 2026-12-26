"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Folder,
  FolderKanban,
  Search,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { ExcelFormatGuide } from "@/components/imports/ExcelFormatGuide";
import {
  useArchivedImportBatches,
  useImportBatches,
  useInvalidateImports,
} from "@/hooks/useCaseImports";
import { useClaimantOrgsList } from "@/hooks/usePlatformUsers";
import { caseImportsApi } from "@/lib/api/caseImports";
import { ApiError, parseApiError } from "@/lib/api/errors";
import { BATCH_STATUS_META, MAX_IMPORT_SHEET_MB } from "@/lib/caseImports";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatFileSize, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { CaseImportBatchStatus } from "@/types/caseImports";

type HubTab = "active" | "requests" | "folders" | "archived";
const PAGE_SIZE = 20;

const STATUS_FILTERS: Array<{ value: "" | CaseImportBatchStatus; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "PARSING", label: "Parsing" },
  { value: "UNDER_REVIEW", label: "In review" },
  { value: "READY_FOR_REVIEW", label: "Ready for review" },
  { value: "VALIDATED", label: "Ready" },
  { value: "HAS_ERRORS", label: "Needs fixes" },
  { value: "CHANGES_REQUESTED", label: "Changes requested" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CONFIRMING", label: "Creating cases" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PARTIAL", label: "Partial" },
  { value: "FAILED", label: "Failed" },
];

export function ImportsClient() {
  const router = useRouter();
  const orgSelectId = useId();
  const folderOrgSelectId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const invalidateImports = useInvalidateImports();

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const canReadAll = hasAnyPermission("imports:batch:read", "imports:batch:confirm");
  const canRead = canReadAll || hasPermission("imports:batch:read:assigned");
  const canReadFolders = hasAnyPermission(
    "imports:batch:read",
    "imports:folder:read:assigned"
  );
  const canReadArchived = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:archive"
  );
  const canUpload = hasPermission("imports:batch:upload");
  const canTemplate = hasPermission("imports:template:read");
  const canManageOrgs = hasPermission("users:claimants:manage");
  const canConfirm = hasPermission("imports:batch:confirm");

  const [tab, setTab] = useState<HubTab>("active");
  const [statusFilter, setStatusFilter] = useState<"" | CaseImportBatchStatus>("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  // Create folder modal
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [folderOrgId, setFolderOrgId] = useState("");
  const [folderName, setFolderName] = useState("");
  const [folderNotes, setFolderNotes] = useState("");
  const [folderBusy, setFolderBusy] = useState(false);

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadError, setUploadError] = useState<ApiError | null>(null);
  const [uploadStatus, setUploadStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [tab, statusFilter, unassignedOnly]);

  // Lightweight KPI counts
  const activeCountQuery = useImportBatches({ limit: 1, offset: 0 }, canRead);
  const requestsCountQuery = useImportBatches(
    { source_type: "ORG_REQUEST", limit: 1, offset: 0 },
    canRead
  );
  const unassignedCountQuery = useImportBatches(
    { unassigned_only: true, limit: 1, offset: 0 },
    canReadAll
  );

  const activeQuery = useImportBatches(
    {
      status: statusFilter || undefined,
      search: debouncedSearch || undefined,
      unassigned_only: canReadAll && unassignedOnly ? true : undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    canRead && tab === "active"
  );

  const requestsQuery = useImportBatches(
    {
      source_type: "ORG_REQUEST",
      status: statusFilter || undefined,
      search: debouncedSearch || undefined,
      unassigned_only: canReadAll && unassignedOnly ? true : undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    canRead && tab === "requests"
  );

  const archivedQuery = useArchivedImportBatches(
    { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    canReadArchived && tab === "archived"
  );

  const foldersQuery = useQuery({
    queryKey: ["case-imports", "folders", debouncedSearch, page],
    queryFn: () =>
      caseImportsApi.listFolders({
        search: debouncedSearch || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
    enabled: canReadFolders,
  });

  const { data: orgsData } = useClaimantOrgsList(
    { is_active: true, limit: 100, offset: 0 },
    canManageOrgs && (uploadOpen || createFolderOpen || tab === "active" || tab === "requests"),
    5 * 60_000
  );

  const orgMap = useMemo(() => {
    const map = new Map<string, { name: string; code: string }>();
    for (const o of orgsData?.items ?? []) {
      map.set(o.id, { name: o.name, code: o.code });
    }
    return map;
  }, [orgsData]);

  if (!canRead && !canUpload) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to view or upload bulk case imports.
        </p>
        <Link href="/dashboard" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to overview
          </Button>
        </Link>
      </div>
    );
  }

  const folders = foldersQuery.data?.items ?? [];
  const foldersTotal = foldersQuery.data?.total ?? 0;

  const visibleTabs: Array<{ id: HubTab; label: string }> = [
    { id: "active", label: canReadAll ? "Active batches" : "Assigned batches" },
    { id: "requests", label: "Org requests" },
    ...(canReadFolders ? [{ id: "folders" as const, label: "Bulk folders" }] : []),
    ...(canReadArchived ? [{ id: "archived" as const, label: "Archived" }] : []),
  ];

  const currentBatchQuery =
    tab === "requests"
      ? requestsQuery
      : tab === "archived"
        ? archivedQuery
        : activeQuery;
  const items = currentBatchQuery.data?.items ?? [];
  const total =
    tab === "folders" ? foldersTotal : (currentBatchQuery.data?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function handleDownloadTemplate(mode: "simple" | "full" = "simple") {
    setDownloadingTemplate(true);
    try {
      const blob = await caseImportsApi.downloadTemplate(mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        mode === "full"
          ? "iidrc_case_import_template_full.xlsx"
          : "iidrc_case_import_template.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Downloaded import template.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setDownloadingTemplate(false);
    }
  }

  function validateAndSetFile(picked: File | null) {
    setUploadError(null);
    if (!picked) {
      setUploadFile(null);
      return;
    }
    const lower = picked.name.toLowerCase();
    if (!lower.endsWith(".xlsx") && !lower.endsWith(".csv")) {
      const msg = "Only .xlsx and .csv files are supported.";
      setUploadError(
        new ApiError({ status: 400, code: "VALIDATION_ERROR", message: msg })
      );
      toast.error(msg);
      return;
    }
    if (picked.size > MAX_IMPORT_SHEET_MB * 1024 * 1024) {
      const msg = `File exceeds ${MAX_IMPORT_SHEET_MB} MB limit.`;
      setUploadError(
        new ApiError({ status: 413, code: "VALIDATION_ERROR", message: msg })
      );
      toast.error(msg);
      return;
    }
    setUploadFile(picked);
  }

  function handleFilePick(e: ChangeEvent<HTMLInputElement>) {
    validateAndSetFile(e.target.files?.[0] ?? null);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (uploadStatus !== "idle") return;
    validateAndSetFile(e.dataTransfer.files?.[0] ?? null);
  }

  async function handleUploadSubmit() {
    if (!uploadFile) {
      toast.error("Select an .xlsx or .csv file first.");
      return;
    }
    setUploadError(null);
    setUploadPct(0);
    setUploadStatus("loading");
    try {
      const created = await caseImportsApi.uploadBatch({
        file: uploadFile,
        clientOrgId: selectedOrgId || null,
        onUploadProgress: setUploadPct,
      });
      invalidateImports(created.id);
      setUploadStatus("success");
      toast.success(created.message);
      setTimeout(() => {
        setUploadOpen(false);
        setUploadFile(null);
        router.push(`/imports/${created.id}`);
      }, 280);
    } catch (err) {
      setUploadStatus("idle");
      setUploadPct(0);
      setUploadError(parseApiError(err));
    }
  }

  async function handleCreateFolder() {
    if (!folderOrgId || folderName.trim().length < 2) {
      toast.error("Select an organization and enter a folder name.");
      return;
    }
    setFolderBusy(true);
    try {
      const created = await caseImportsApi.createFolder({
        client_org_id: folderOrgId,
        name: folderName.trim(),
        notes: folderNotes.trim() || null,
      });
      toast.success(`Created folder ${created.folder_code}.`);
      setCreateFolderOpen(false);
      setFolderName("");
      setFolderNotes("");
      router.push(`/imports/folders/${created.id}`);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setFolderBusy(false);
    }
  }

  function openUploadModal() {
    setUploadError(null);
    setUploadFile(null);
    setSelectedOrgId("");
    setUploadPct(0);
    setUploadStatus("idle");
    setUploadOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">
            Bulk Cases
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Upload spreadsheets, review organisation requests, verify Excel vs.
            ZIP packages, and organize bulk folders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/cases">
            <Button variant="secondary" size="sm">
              <Briefcase strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>All cases</span>
            </Button>
          </Link>
          {canTemplate && (
            <Button
              variant="secondary"
              size="sm"
              loading={downloadingTemplate}
              loadingText="Downloading…"
              onClick={() => void handleDownloadTemplate("simple")}
            >
              <Download strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
              <span>Template (.xlsx)</span>
            </Button>
          )}
          {canConfirm && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCreateFolderOpen(true)}
            >
              <FolderKanban strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
              <span>New folder</span>
            </Button>
          )}
          {canUpload && (
            <Button size="sm" onClick={openUploadModal}>
              <Upload strokeWidth={1.7} className="h-3.5 w-3.5" />
              <span>Upload batch</span>
            </Button>
          )}
        </div>
      </section>

      {/* Interactive KPI Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setTab("active");
            setUnassignedOnly(false);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            tab === "active" && !unassignedOnly && "bg-gold-soft/25"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            {canReadAll ? "Active batches" : "Assigned batches"}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {activeCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            All non-archived imports
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("requests");
            setUnassignedOnly(false);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            tab === "requests" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Org requests
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {requestsCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Submitted via claimant portal
          </p>
        </button>

        {canReadAll ? (
          <button
            type="button"
            onClick={() => {
              setTab("active");
              setUnassignedOnly(true);
            }}
            className={cn(
              "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
              unassignedOnly && "bg-gold-soft/35"
            )}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Unassigned batches
            </p>
            <p
              className={cn(
                "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
                (unassignedCountQuery.data?.total ?? 0) > 0
                  ? "text-amber-700"
                  : "text-ink"
              )}
            >
              {unassignedCountQuery.data?.total ?? 0}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Awaiting Case Manager
            </p>
          </button>
        ) : (
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Unassigned
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-ink-muted">—</p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Admin view</p>
          </div>
        )}

        {canReadFolders ? (
          <button
            type="button"
            onClick={() => setTab("folders")}
            className={cn(
              "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
              tab === "folders" && "bg-gold-soft/35"
            )}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Bulk folders
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {foldersTotal}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Grouped portfolio dockets
            </p>
          </button>
        ) : (
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Bulk folders
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-ink-muted">—</p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Assigned access</p>
          </div>
        )}
      </section>

      {/* Main Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" className="flex items-center gap-1 overflow-x-auto">
            {visibleTabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    active ? "text-ink" : "text-ink-muted hover:text-ink"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="imports-hub-pill"
                      transition={{ duration: 0.22, ease: EASE_SLEEK }}
                      className="absolute inset-0 rounded-full border border-gold/35 bg-gold-soft"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab !== "archived" && (
              <div className="relative min-w-[200px] flex-1 sm:flex-initial lg:w-56">
                <Search
                  strokeWidth={1.6}
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={
                    tab === "folders"
                      ? "Search folders or org…"
                      : "Search batch code or file…"
                  }
                  className="h-9 w-full rounded-full border border-border bg-canvas pl-8.5 pr-8 text-xs text-ink placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setDebouncedSearch("");
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
                  >
                    <X strokeWidth={1.75} className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {(tab === "active" || tab === "requests") && (
              <>
                {canReadAll && (
                  <button
                    type="button"
                    onClick={() => setUnassignedOnly((v) => !v)}
                    className={cn(
                      "h-9 rounded-full border px-3.5 text-xs font-medium transition-colors cursor-pointer",
                      unassignedOnly
                        ? "border-gold/50 bg-gold-soft text-ink"
                        : "border-border bg-surface text-ink-muted hover:text-ink"
                    )}
                  >
                    Unassigned only
                  </button>
                )}
                <select
                  aria-label="Filter batches by status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "" | CaseImportBatchStatus)
                  }
                  className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none focus:border-gold"
                >
                  {STATUS_FILTERS.map((opt) => (
                    <option key={opt.value || "all"} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>

        {/* Folder Grid View */}
        {tab === "folders" ? (
          foldersQuery.error ? (
            <div className="p-5">
              <AlertBanner
                variant="error"
                title="Could not load folders"
                message={parseApiError(foldersQuery.error).message}
              />
            </div>
          ) : foldersQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-40 w-full rounded-2xl" />
              ))}
            </div>
          ) : folders.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
                <FolderKanban strokeWidth={1.5} className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">
                No bulk case folders yet
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Folders are created automatically on batch confirmation or via
                New folder.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {folders.map((f) => (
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
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-[11px] tabular-nums">
                      <span className="rounded-md border border-border bg-surface px-2 py-0.5 font-semibold text-ink">
                        {f.case_count} {f.case_count === 1 ? "case" : "cases"}
                      </span>
                      <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-ink-muted">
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
                        Arb:{" "}
                        <span className="font-medium text-ink">
                          {f.assigned_arbitrator?.full_name ?? "Unassigned"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-t border-border/80 pt-3">
                    <Link href={`/imports/folders/${f.id}`} className="flex-1">
                      <Button variant="secondary" size="sm" className="w-full">
                        Open folder
                      </Button>
                    </Link>
                    <Link href={`/cases?folderId=${f.id}`}>
                      <Button variant="ghost" size="sm">
                        Cases
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : currentBatchQuery.error ? (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load import batches"
              message={parseApiError(currentBatchQuery.error).message}
              action={
                <button
                  type="button"
                  onClick={() => void currentBatchQuery.refetch()}
                  className="font-semibold underline cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          </div>
        ) : currentBatchQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <FileSpreadsheet strokeWidth={1.5} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              {tab === "archived"
                ? "No archived import batches"
                : tab === "requests"
                  ? "No organisation bulk requests"
                  : unassignedOnly
                    ? "No unassigned import batches"
                    : "No import batches yet"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {tab === "archived"
                ? "Archived batches can be inspected and restored here."
                : "Download the Sheet1 template or upload an .xlsx / .csv file to stage cases."}
            </p>
            {canUpload && tab !== "archived" && (
              <div className="mt-5">
                <Button size="sm" onClick={openUploadModal}>
                  Upload first batch
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div data-lenis-prevent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Batch</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned CM</th>
                  <th className="px-4 py-3">ZIP</th>
                  <th className="px-4 py-3 text-right">Rows</th>
                  <th className="px-4 py-3 text-right">Valid</th>
                  <th className="px-4 py-3 text-right">Invalid</th>
                  <th className="px-4 py-3 text-right">Created</th>
                  <th className="px-4 py-3">Uploaded</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {items.map((b) => {
                  const meta = BATCH_STATUS_META[b.status] ?? {
                    label: b.status,
                    variant: "neutral" as const,
                  };
                  const orgName =
                    b.client_org_name ??
                    (b.client_org_id ? orgMap.get(b.client_org_id)?.name : null);

                  return (
                    <tr
                      key={b.id}
                      className="group transition-colors hover:bg-canvas/70"
                    >
                      <td className="max-w-[260px] px-5 py-3.5">
                        <Link href={`/imports/${b.id}`} className="block min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-ink">
                              {b.batch_code}
                            </span>
                            <span className="rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                              {b.file_format}
                            </span>
                            {b.source_type === "ORG_REQUEST" && (
                              <Badge variant="gold" size="sm">
                                Org
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-ink group-hover:text-gold-hover">
                            {b.file_name}
                          </p>
                          {orgName && (
                            <p className="truncate text-[10.5px] text-ink-muted">
                              {orgName}
                            </p>
                          )}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={meta.variant} size="sm" dot>
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-[11px]">
                        {b.assigned_case_manager_name ? (
                          <span className="font-medium text-ink">
                            {b.assigned_case_manager_name}
                          </span>
                        ) : (
                          <span className="text-ink-muted/75">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[10.5px] text-ink-muted">
                        {b.zip_status ?? "NONE"}
                        {(b.missing_pdf_count ?? 0) > 0 && (
                          <span className="ml-1 font-semibold text-amber-700">
                            (-{b.missing_pdf_count})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink-muted">
                        {b.total_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-emerald-700">
                        {b.valid_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-red-700">
                        {b.invalid_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                        {b.created_cases_count}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                        {formatISTDate(b.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/imports/${b.id}`}
                          aria-label={`Open ${b.batch_code}`}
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
        )}

        <div className="flex items-center justify-between border-t border-border bg-canvas/55 px-5 py-3 text-xs text-ink-muted">
          <span className="tabular-nums">
            Showing {total === 0 ? 0 : page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, total)} of {total}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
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
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight strokeWidth={1.6} className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Upload Batch Modal (with Excel Required Format guide) */}
      <Modal
        open={uploadOpen}
        onClose={uploadStatus === "loading" ? () => {} : () => setUploadOpen(false)}
        title="Upload import batch"
        subtitle="Upload an .xlsx or .csv spreadsheet matching the required Sheet1 columns below."
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={uploadStatus === "loading"}
              onClick={() => setUploadOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={uploadStatus}
              disabled={!uploadFile}
              loadingText="Uploading…"
              successText="Queued"
              onClick={() => void handleUploadSubmit()}
            >
              Upload &amp; parse
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {uploadError && (
            <AlertBanner
              variant="error"
              title="Upload failed"
              message={uploadError.message}
              requestId={uploadError.status >= 500 ? uploadError.requestId : null}
            />
          )}

          {canManageOrgs && (
            <div>
              <label
                htmlFor={orgSelectId}
                className="mb-1.5 block text-xs font-semibold text-ink"
              >
                Client organization (optional)
              </label>
              <select
                id={orgSelectId}
                value={selectedOrgId}
                disabled={uploadStatus !== "idle"}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
              >
                <option value="">None / Unassigned org</option>
                {(orgsData?.items ?? []).map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Excel Required Format Guide */}
          <ExcelFormatGuide
            compact
            downloadingTemplate={downloadingTemplate}
            onDownloadTemplate={
              canTemplate ? () => void handleDownloadTemplate("simple") : undefined
            }
          />

          {/* Dropzone */}
          <div
            onClick={() => {
              if (!uploadFile && uploadStatus === "idle") {
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (uploadStatus === "idle") setDragActive(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragActive(false);
            }}
            onDrop={handleDrop}
            className={cn(
              "rounded-2xl border border-dashed p-5 text-center transition-colors",
              !uploadFile && uploadStatus === "idle" && "cursor-pointer",
              dragActive
                ? "border-gold bg-gold-soft/50"
                : uploadFile
                  ? "border-gold/50 bg-canvas/85"
                  : "border-border bg-canvas/60 hover:border-gold/60 hover:bg-surface"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv"
              className="sr-only"
              onChange={handleFilePick}
            />
            {uploadFile ? (
              <div className="flex flex-col items-center justify-between gap-3 text-left sm:flex-row">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-hover">
                    <FileSpreadsheet strokeWidth={1.65} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">
                      {uploadFile.name}
                    </p>
                    <p className="text-[11px] tabular-nums text-ink-muted">
                      {formatFileSize(uploadFile.size)}
                    </p>
                  </div>
                </div>
                {uploadStatus === "idle" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-gold/55 cursor-pointer"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadFile(null)}
                      className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <FileSpreadsheet
                  strokeWidth={1.5}
                  className="mx-auto h-6 w-6 text-ink-muted"
                />
                <p className="mt-2 text-xs font-semibold text-ink">
                  Drop your Excel/CSV file here, or click to browse
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  .xlsx or .csv · Max {MAX_IMPORT_SHEET_MB} MB · Uses Sheet1
                </p>
              </>
            )}
          </div>

          {uploadStatus === "loading" && uploadPct > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[10.5px] tabular-nums text-ink-muted">
                <span>Uploading batch…</span>
                <span>{uploadPct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-border/80">
                <div
                  style={{ width: `${uploadPct}%` }}
                  className="h-full rounded-full bg-gold transition-[width] duration-200"
                />
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Create Bulk Folder Modal */}
      <Modal
        open={createFolderOpen}
        onClose={folderBusy ? () => {} : () => setCreateFolderOpen(false)}
        title="Create bulk case folder"
        subtitle="Groups an organisation's bulk batch(es) and created cases together."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={folderBusy}
              onClick={() => setCreateFolderOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              loading={folderBusy}
              disabled={!folderOrgId || folderName.trim().length < 2}
              onClick={() => void handleCreateFolder()}
            >
              Create folder
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div>
            <label
              htmlFor={folderOrgSelectId}
              className="mb-1.5 block text-xs font-semibold text-ink"
            >
              Organisation <span className="text-gold">*</span>
            </label>
            <select
              id={folderOrgSelectId}
              value={folderOrgId}
              onChange={(e) => setFolderOrgId(e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
            >
              <option value="">Select active organisation</option>
              {(orgsData?.items ?? []).map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.code})
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Folder name"
            required
            placeholder="e.g., Acme Finance — Dec 2026"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
          />
          <Input
            label="Notes (optional)"
            placeholder="Portfolio batch notes"
            value={folderNotes}
            onChange={(e) => setFolderNotes(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}