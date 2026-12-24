"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Upload,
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
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  BulkCaseFolderSummary,
  CaseImportBatchStatus,
} from "@/types/caseImports";

type HubTab = "active" | "requests" | "folders" | "archived";
const PAGE_SIZE = 20;

const STATUS_FILTERS: Array<{ value: "" | CaseImportBatchStatus; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "PARSING", label: "Parsing" },
  { value: "VALIDATED", label: "Ready" },
  { value: "HAS_ERRORS", label: "Needs fixes" },
  { value: "UNDER_REVIEW", label: "In review" },
  { value: "CHANGES_REQUESTED", label: "Changes requested" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CONFIRMING", label: "Creating cases" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PARTIAL", label: "Partial" },
  { value: "FAILED", label: "Failed" },
];

export function ImportsClient() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const invalidateImports = useInvalidateImports();

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canRead = hasPermission("imports:batch:read");
  const canUpload = hasPermission("imports:batch:upload");
  const canTemplate = hasPermission("imports:template:read");
  const canManageOrgs = hasPermission("users:claimants:manage");
  const canConfirm = hasPermission("imports:batch:confirm");

  const [tab, setTab] = useState<HubTab>("active");
  const [statusFilter, setStatusFilter] = useState<"" | CaseImportBatchStatus>("");
  const [page, setPage] = useState(0);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  // Folders state (wired to GET/POST /case-imports/folders)
  const [folders, setFolders] = useState<BulkCaseFolderSummary[]>([]);
  const [foldersTotal, setFoldersTotal] = useState(0);
  const [foldersLoading, setFoldersLoading] = useState(false);
  const [foldersError, setFoldersError] = useState<ApiError | null>(null);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [folderOrgId, setFolderOrgId] = useState("");
  const [folderName, setFolderName] = useState("");
  const [folderNotes, setFolderNotes] = useState("");
  const [folderBusy, setFolderBusy] = useState(false);

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadError, setUploadError] = useState<ApiError | null>(null);
  const [uploadStatus, setUploadStatus] = useState<ButtonStatus>("idle");

  const activeQuery = useImportBatches(
    {
      status: statusFilter || undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    canRead && tab === "active"
  );

  const requestsQuery = useImportBatches(
    {
      source_type: "ORG_REQUEST",
      status: statusFilter || undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    canRead && tab === "requests"
  );

  const archivedQuery = useArchivedImportBatches(
    { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    canRead && tab === "archived"
  );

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

  useEffect(() => {
    setPage(0);
  }, [tab, statusFilter]);

  useEffect(() => {
    if (!canRead || tab !== "folders") return;
    let cancelled = false;
    setFoldersLoading(true);
    setFoldersError(null);
    caseImportsApi
      .listFolders({ limit: PAGE_SIZE, offset: page * PAGE_SIZE })
      .then((res) => {
        if (cancelled) return;
        setFolders(res.items ?? []);
        setFoldersTotal(res.total ?? 0);
      })
      .catch((err) => {
        if (cancelled) return;
        setFoldersError(parseApiError(err));
      })
      .finally(() => {
        if (!cancelled) setFoldersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canRead, tab, page]);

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

  const currentBatchQuery =
    tab === "requests"
      ? requestsQuery
      : tab === "archived"
        ? archivedQuery
        : activeQuery;
  const items = currentBatchQuery.data?.items ?? [];
  const total = tab === "folders" ? foldersTotal : (currentBatchQuery.data?.total ?? 0);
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

  function handleFilePick(e: ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    const picked = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!picked) return;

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

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[26px]">
            Bulk case imports
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Review organisation requests, verify Excel vs. ZIP packages, manage
            bulk case folders, and create dockets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canTemplate && (
            <Button
              variant="secondary"
              size="md"
              loading={downloadingTemplate}
              loadingText="Downloading…"
              onClick={() => void handleDownloadTemplate("simple")}
            >
              <Download strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
              <span>Template (.xlsx)</span>
            </Button>
          )}
          {canConfirm && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => setCreateFolderOpen(true)}
            >
              <FolderKanban strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
              <span>New folder</span>
            </Button>
          )}
          {canUpload && (
            <Button
              size="md"
              onClick={() => {
                setUploadError(null);
                setUploadFile(null);
                setSelectedOrgId("");
                setUploadPct(0);
                setUploadStatus("idle");
                setUploadOpen(true);
              }}
            >
              <Upload strokeWidth={1.7} className="h-4 w-4" />
              <span>Upload batch</span>
            </Button>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div role="tablist" className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: "active", label: "Active batches" },
                { id: "requests", label: "Org requests" },
                { id: "folders", label: "Bulk folders" },
                { id: "archived", label: "Archived" },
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
                    "relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active ? "text-ink" : "text-ink-muted hover:text-ink"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="imports-hub-pill"
                      transition={{ duration: 0.22, ease: EASE_SLEEK }}
                      className="absolute inset-0 rounded-full border border-gold/30 bg-gold-soft"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>

          {(tab === "active" || tab === "requests") && (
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
          )}
        </div>

        {tab === "folders" ? (
          foldersError ? (
            <div className="p-5">
              <AlertBanner
                variant="error"
                title="Could not load folders"
                message={foldersError.message}
              />
            </div>
          ) : foldersLoading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : folders.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <FolderKanban
                strokeWidth={1.5}
                className="mx-auto h-6 w-6 text-ink-muted"
              />
              <p className="mt-3 text-sm font-medium text-ink">
                No bulk case folders yet
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Folders are created automatically on batch confirmation or via
                New folder.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-5 py-3">Folder</th>
                    <th className="px-4 py-3">Organisation</th>
                    <th className="px-4 py-3">CM / Arbitrator</th>
                    <th className="px-4 py-3 text-right">Batches</th>
                    <th className="px-4 py-3 text-right">Cases</th>
                    <th className="px-5 py-3 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {folders.map((f) => (
                    <tr
                      key={f.id}
                      className="group transition-colors hover:bg-canvas/70"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/imports/folders/${f.id}`}
                          className="block"
                        >
                          <span className="font-mono text-[11px] font-semibold text-ink">
                            {f.folder_code}
                          </span>
                          <p className="mt-0.5 text-xs font-medium text-ink group-hover:text-gold-hover">
                            {f.name}
                          </p>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-ink-muted">
                        {f.client_org_name ?? f.client_org_id}
                      </td>
                      <td className="px-4 py-3.5 text-[11px] text-ink-muted">
                        <div>
                          CM: {f.assigned_case_manager?.staff_code ?? "Unassigned"}
                        </div>
                        <div>
                          Arb: {f.assigned_arbitrator?.staff_code ?? "Unassigned"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {f.batch_count}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium tabular-nums text-ink">
                        {f.case_count}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/imports/folders/${f.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:border hover:border-border hover:bg-surface hover:text-gold-hover"
                        >
                          <ArrowUpRight strokeWidth={1.5} className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                  className="font-medium underline cursor-pointer"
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
            <FileSpreadsheet
              strokeWidth={1.5}
              className="mx-auto h-6 w-6 text-ink-muted"
            />
            <p className="mt-3 text-sm font-medium text-ink">
              {tab === "archived"
                ? "No archived import batches"
                : tab === "requests"
                  ? "No organisation bulk requests"
                  : "No import batches yet"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {tab === "archived"
                ? "Archived batches can be inspected and restored here."
                : "Download the template or upload an .xlsx / .csv file to stage cases."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Batch</th>
                  <th className="px-4 py-3">Status</th>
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
                          <div className="flex items-center gap-2">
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
                          <p className="mt-0.5 truncate text-xs font-medium text-ink group-hover:text-gold-hover">
                            {b.file_name}
                          </p>
                          {orgName && (
                            <p className="truncate text-[10px] text-ink-muted">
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
                      <td className="px-4 py-3.5 font-mono text-[10px] text-ink-muted">
                        {b.zip_status ?? "NONE"}
                        {(b.missing_pdf_count ?? 0) > 0 && (
                          <span className="ml-1 text-amber-700">
                            (-{b.missing_pdf_count})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink-muted">
                        {b.total_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium tabular-nums text-emerald-700">
                        {b.valid_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium tabular-nums text-red-700">
                        {b.invalid_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium tabular-nums text-ink">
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
                          <ArrowUpRight strokeWidth={1.5} className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border bg-canvas/50 px-5 py-3 text-xs text-ink-muted">
          <span className="tabular-nums">
            Showing {total === 0 ? 0 : page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, total)} of {total}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-ink disabled:opacity-45 cursor-pointer"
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
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-ink disabled:opacity-45 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight strokeWidth={1.5} className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Upload Batch Modal */}
      <Modal
        open={uploadOpen}
        onClose={uploadStatus === "loading" ? () => {} : () => setUploadOpen(false)}
        title="Upload import batch"
        subtitle="Upload an .xlsx or .csv spreadsheet to parse, validate, and stage cases."
        size="md"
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
                htmlFor="import-org-select"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Client organization (optional)
              </label>
              <select
                id="import-org-select"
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

          <div className="rounded-2xl border border-dashed border-border bg-canvas/60 p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv"
              className="sr-only"
              onChange={handleFilePick}
            />
            <FileSpreadsheet
              strokeWidth={1.5}
              className="mx-auto h-6 w-6 text-ink-muted"
            />
            <p className="mt-2 text-xs font-medium text-ink">
              {uploadFile ? uploadFile.name : "Choose an .xlsx or .csv file"}
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              Max {MAX_IMPORT_SHEET_MB} MB · Uses Sheet1 or Cases worksheet
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={uploadStatus !== "idle"}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3.5"
            >
              Select spreadsheet
            </Button>
          </div>

          {uploadStatus === "loading" && uploadPct > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] tabular-nums text-ink-muted">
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
        subtitle="One folder groups an organisation's bulk batch(es) and created cases."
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
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Organisation
            </label>
            <select
              value={folderOrgId}
              onChange={(e) => setFolderOrgId(e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink outline-none focus:border-gold"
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