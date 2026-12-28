"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Folder,
  Lock,
  Send,
  TableProperties,
  Upload,
} from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { UploadBulkNoticeModal } from "@/components/bulk-notices/UploadBulkNoticeModal";
import {
  useBulkNoticeBatches,
  useBulkNoticeStages,
} from "@/hooks/useBulkNotices";
import { useClaimantOrgsList } from "@/hooks/usePlatformUsers";
import { caseImportsApi } from "@/lib/api/caseImports";
import { parseApiError } from "@/lib/api/errors";
import {
  BATCH_STATUS_META,
  BULK_NOTICE_POLL_INTERVAL_MS,
  isBulkBatchInFlight,
} from "@/lib/bulkNotices";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { BulkNoticeBatchStatus } from "@/types/bulknotices";

const PAGE_SIZE = 20;

const STATUS_FILTER_OPTIONS: Array<{
  value: "" | BulkNoticeBatchStatus;
  label: string;
}> = [
  { value: "", label: "All statuses" },
  { value: "UPLOADED", label: "Uploaded" },
  { value: "SPLITTING", label: "Splitting & verifying" },
  { value: "READY_TO_DISPATCH", label: "Ready to dispatch" },
  { value: "HAS_ISSUES", label: "Needs review" },
  { value: "DISPATCHING", label: "Dispatching" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PARTIAL", label: "Partial" },
  { value: "FAILED", label: "Failed" },
];

export function BulkNoticesHubClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const canBulkNotices = hasPermission("notices:bulk:send");
  const canManageOrgs = hasPermission("users:claimants:manage");
  const canReadFolders = hasAnyPermission(
    "imports:batch:read",
    "imports:folder:read:assigned"
  );

  const urlKey = searchParams.toString();
  const initialFolderId = searchParams.get("folderId") ?? "";
  const initialOrgId = searchParams.get("orgId") ?? "";
  const initialOpenUpload = searchParams.get("upload") === "1";

  const [statusFilter, setStatusFilter] = useState<"" | BulkNoticeBatchStatus>(
    ""
  );
  const [stageFilter, setStageFilter] = useState<string>("");
  const [orgFilter, setOrgFilter] = useState<string>(initialOrgId);
  const [folderFilter, setFolderFilter] = useState<string>(initialFolderId);
  const [page, setPage] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(
    Boolean(initialOpenUpload && canBulkNotices)
  );

  const prevUrlKeyRef = useRef(urlKey);

  useEffect(() => {
    if (urlKey === prevUrlKeyRef.current) return;
    prevUrlKeyRef.current = urlKey;
    const nextFolder = searchParams.get("folderId") ?? "";
    const nextOrg = searchParams.get("orgId") ?? "";
    setFolderFilter(nextFolder);
    setOrgFilter(nextOrg);
    setPage(0);
    if (searchParams.get("upload") === "1" && canBulkNotices) {
      setUploadOpen(true);
    }
  }, [urlKey, searchParams, canBulkNotices]);

  // Reference metadata for dropdowns & readable labels
  const { data: stagesData } = useBulkNoticeStages(canBulkNotices);
  const { data: orgsData } = useClaimantOrgsList(
    { limit: 100, offset: 0 },
    canBulkNotices && canManageOrgs,
    5 * 60_000
  );
  const { data: foldersData } = useQuery({
    queryKey: ["case-imports", "folders", "bulk-notice-hub"],
    queryFn: () => caseImportsApi.listFolders({ limit: 100, offset: 0 }),
    enabled: canBulkNotices && canReadFolders,
    staleTime: 60_000,
  });

  const orgMap = useMemo(() => {
    const map = new Map<string, { name: string; code: string }>();
    for (const o of orgsData?.items ?? []) {
      map.set(o.id, { name: o.name, code: o.code });
    }
    return map;
  }, [orgsData]);

  const folderMap = useMemo(() => {
    const map = new Map<string, { name: string; code: string }>();
    for (const f of foldersData?.items ?? []) {
      map.set(f.id, { name: f.name, code: f.folder_code });
    }
    return map;
  }, [foldersData]);

  // Lightweight KPI counts
  const allCountQuery = useBulkNoticeBatches(
    { limit: 1, offset: 0 },
    canBulkNotices
  );
  const readyCountQuery = useBulkNoticeBatches(
    { status: "READY_TO_DISPATCH", limit: 1, offset: 0 },
    canBulkNotices
  );
  const issuesCountQuery = useBulkNoticeBatches(
    { status: "HAS_ISSUES", limit: 1, offset: 0 },
    canBulkNotices
  );
  const completedCountQuery = useBulkNoticeBatches(
    { status: "COMPLETED", limit: 1, offset: 0 },
    canBulkNotices
  );

  // Main paginated batches query
  const listParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      stage_no: stageFilter ? Number(stageFilter) : undefined,
      claimant_org_id: orgFilter || undefined,
      folder_id: folderFilter || undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    }),
    [statusFilter, stageFilter, orgFilter, folderFilter, page]
  );

  const { data, isLoading, isFetching, error, refetch } =
    useBulkNoticeBatches(listParams, canBulkNotices);

  const items = useMemo(() => data?.items ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Keep badges fresh while any visible batch is still splitting or dispatching
  const hasInFlightRows = useMemo(
    () => items.some((b) => isBulkBatchInFlight(b.status)),
    [items]
  );

  useEffect(() => {
    if (!hasInFlightRows || !canBulkNotices) return;
    const timer = setInterval(() => {
      void refetch();
    }, BULK_NOTICE_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [hasInFlightRows, canBulkNotices, refetch]);

  if (!canBulkNotices) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You need the{" "}
          <span className="font-mono text-ink">notices:bulk:send</span>{" "}
          permission to manage bulk mail-merge notices.
        </p>
        <Link href="/dashboard" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to overview
          </Button>
        </Link>
      </div>
    );
  }

  const hasActiveFilters = Boolean(
    statusFilter || stageFilter || orgFilter || folderFilter
  );
  const activeFolderLabel = folderFilter
    ? folderMap.get(folderFilter)
    : undefined;

  function clearFilters() {
    setStatusFilter("");
    setStageFilter("");
    setOrgFilter("");
    setFolderFilter("");
    setPage(0);
    if (urlKey) {
      router.replace("/bulk-notices");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">
            Bulk notice PDFs
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Split combined mail-merge PDFs, verify every Loan ID against live
            cases, and dispatch stage notices safely across all channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/imports">
            <Button variant="secondary" size="sm">
              <TableProperties strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Bulk cases</span>
            </Button>
          </Link>
          <Button size="sm" onClick={() => setUploadOpen(true)}>
            <Upload strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>Upload master PDF</span>
          </Button>
        </div>
      </section>

      {/* Interactive 4-KPI Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter("");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            statusFilter === "" && "bg-gold-soft/25"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Total batches
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {allCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Stages 02–11 uploads
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("READY_TO_DISPATCH");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            statusFilter === "READY_TO_DISPATCH" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Ready to dispatch
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-gold-hover">
            {readyCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Passed all verification checks
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("HAS_ISSUES");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            statusFilter === "HAS_ISSUES" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Needs review
          </p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
              (issuesCountQuery.data?.total ?? 0) > 0
                ? "text-amber-700"
                : "text-ink"
            )}
          >
            {issuesCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Mismatches or uncreated cases
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("COMPLETED");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            statusFilter === "COMPLETED" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Completed
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-emerald-700">
            {completedCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Vaulted &amp; dispatched cleanly
          </p>
        </button>
      </section>

      {/* Active Folder Scope Banner */}
      {folderFilter && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-gold-soft/35 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-ink">
            <Folder strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
            <span>
              Scoped to folder:{" "}
              <strong>
                {activeFolderLabel
                  ? `${activeFolderLabel.code} — ${activeFolderLabel.name}`
                  : folderFilter}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/imports/folders/${folderFilter}`}
              className="font-medium text-gold-hover underline underline-offset-4"
            >
              Open folder
            </Link>
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-gold/55 cursor-pointer"
            >
              Clear scope
            </button>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter batches by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | BulkNoticeBatchStatus);
                setPage(0);
              }}
              className="h-9 rounded-full border border-border bg-canvas px-3.5 text-xs font-medium text-ink outline-none focus:border-gold focus:bg-surface"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter batches by stage"
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setPage(0);
              }}
              className="h-9 rounded-full border border-border bg-canvas px-3.5 text-xs font-medium text-ink outline-none focus:border-gold focus:bg-surface"
            >
              <option value="">All stages (02–11)</option>
              {(stagesData ?? []).map((s) => (
                <option key={s.stage_no} value={String(s.stage_no)}>
                  Stage {String(s.stage_no).padStart(2, "0")} — {s.doc_type}
                </option>
              ))}
            </select>

            {canManageOrgs && (
              <select
                aria-label="Filter batches by organization"
                value={orgFilter}
                onChange={(e) => {
                  setOrgFilter(e.target.value);
                  setPage(0);
                }}
                className="h-9 rounded-full border border-border bg-canvas px-3.5 text-xs font-medium text-ink outline-none focus:border-gold focus:bg-surface"
              >
                <option value="">All organizations</option>
                {(orgsData?.items ?? []).map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.code})
                  </option>
                ))}
              </select>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-surface px-3 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
              >
                <FilterX strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {hasInFlightRows && (
            <span className="text-[11px] font-medium text-gold-hover">
              Live status refresh active (2.5s)
            </span>
          )}
        </div>

        {error && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load bulk notice batches"
              message={parseApiError(error).message}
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
        )}

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <Send strokeWidth={1.5} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              {hasActiveFilters
                ? "No bulk notice batches match your filters"
                : "No bulk notice batches yet"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Upload one combined mail-merge PDF (e.g., 4 cases × 4 pages = 16
              pages) to split, verify, and dispatch safely.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              {hasActiveFilters && (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                Upload first PDF
              </Button>
            </div>
          </div>
        ) : (
          <div
            data-lenis-prevent
            className={cn(
              "overflow-x-auto transition-opacity",
              isFetching && "opacity-80"
            )}
          >
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Batch</th>
                  <th className="px-4 py-3">Stage &amp; Doc</th>
                  <th className="px-4 py-3">Split Mode</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Ready</th>
                  <th className="px-4 py-3 text-right">Issues</th>
                  <th className="px-4 py-3 text-right">Not Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {items.map((b) => {
                  const meta = BATCH_STATUS_META[b.status] ?? {
                    label: b.status,
                    variant: "neutral" as const,
                  };
                  const orgLabel = b.claimant_org_id
                    ? orgMap.get(b.claimant_org_id)?.name
                    : null;
                  const fLabel = b.folder_id
                    ? folderMap.get(b.folder_id)?.code
                    : null;

                  return (
                    <tr
                      key={b.id}
                      className="group transition-colors hover:bg-canvas/70"
                    >
                      <td className="max-w-[260px] px-5 py-3.5">
                        <Link
                          href={`/bulk-notices/${b.id}`}
                          className="block min-w-0"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-ink">
                              {b.batch_code}
                            </span>
                            {b.master_purged_at && (
                              <span
                                title="Combined master PDF purged after dispatch (DPDP)"
                                className="inline-flex items-center gap-0.5 rounded border border-border bg-canvas px-1.5 py-[1px] text-[10px] text-ink-muted"
                              >
                                <Lock strokeWidth={1.5} className="h-2.5 w-2.5" />
                                Purged
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-ink group-hover:text-gold-hover">
                            {b.master_file_name}
                          </p>
                          {(orgLabel || fLabel) && (
                            <p className="truncate text-[10.5px] text-ink-muted">
                              {[orgLabel, fLabel].filter(Boolean).join(" · ")}
                            </p>
                          )}
                        </Link>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink tabular-nums">
                          Stage {String(b.stage_no).padStart(2, "0")}
                        </p>
                        <p className="mt-0.5 font-mono text-[10.5px] text-ink-muted">
                          {b.doc_type}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-[11px] text-ink-muted">
                        <p className="font-medium text-ink">
                          {b.split_mode === "FIXED_ANCHOR_VERIFIED"
                            ? `Fixed (${b.pages_per_doc ?? "?"} pp)`
                            : "Dynamic anchor"}
                        </p>
                        <p className="mt-0.5 tabular-nums">
                          {b.total_pages > 0 ? `${b.total_pages} pp total` : "—"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-right tabular-nums text-ink-muted">
                        {b.total_slices}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-emerald-700">
                        {b.ready_count}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-red-700">
                        {b.issue_count}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {b.not_created_count > 0 ? (
                          <span className="font-semibold text-amber-700">
                            {b.not_created_count}
                          </span>
                        ) : (
                          <span className="text-ink-muted">0</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant={meta.variant} size="sm" dot>
                            {meta.label}
                          </Badge>
                          {isBulkBatchInFlight(b.status) &&
                            b.job &&
                            b.job.progress_pct > 0 && (
                              <span className="text-[10px] tabular-nums text-ink-muted">
                                {b.job.progress_pct}%
                              </span>
                            )}
                          {(b.status === "COMPLETED" ||
                            b.status === "PARTIAL") && (
                            <span className="text-[10px] tabular-nums text-ink-muted">
                              {b.dispatched_count} sent
                              {b.failed_count > 0
                                ? ` · ${b.failed_count} failed`
                                : ""}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                        {formatISTDate(b.created_at)}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/bulk-notices/${b.id}`}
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
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight strokeWidth={1.5} className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      <UploadBulkNoticeModal
        open={uploadOpen}
        initialFolderId={folderFilter || null}
        initialOrgId={orgFilter || null}
        onClose={() => setUploadOpen(false)}
        onUploaded={(batch) => {
          setUploadOpen(false);
          router.push(`/bulk-notices/${batch.id}`);
        }}
      />
    </div>
  );
}