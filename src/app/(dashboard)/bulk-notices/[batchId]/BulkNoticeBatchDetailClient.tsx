"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FilterX,
  Folder,
  Link2,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Send,
  SkipForward,
  Undo2,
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
import { ConfirmBulkDispatchModal } from "@/components/bulk-notices/ConfirmBulkDispatchModal";
import { Modal } from "@/components/cases/Modal";
import {
  useBulkNoticeBatch,
  useBulkNoticeItems,
  usePatchBulkNoticeItem,
} from "@/hooks/useBulkNotices";
import { bulkNoticesApi } from "@/lib/api/bulkNotices";
import { apiClient } from "@/lib/api/client";
import { parseApiError } from "@/lib/api/errors";
import {
  BATCH_STATUS_META,
  DISPATCH_STATUS_META,
  HARD_NON_OVERRIDABLE_STATUSES,
  MATCH_STATUS_META,
  SPLIT_MODE_META,
  canManuallyBindSlice,
  formatBulkNoticeWarning,
  formatShortSha256,
  formatSliceBytes,
  isBulkBatchInFlight,
  isBulkBatchLocked,
} from "@/lib/bulkNotices";
import { isValidUuid } from "@/lib/cases";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  BulkNoticeDispatchStatus,
  BulkNoticeItemResponse,
  BulkNoticeMatchStatus,
  BulkNoticePreviewResponse,
} from "@/types/bulknotices";
import type { CaseListItem, CaseListResponse } from "@/types/cases";

const PAGE_SIZE = 50;

const MATCH_STATUS_FILTER_PILLS: Array<{
  value: "" | BulkNoticeMatchStatus;
  label: string;
}> = [
  { value: "", label: "All" },
  { value: "READY", label: "Ready" },
  { value: "CASE_NOT_CREATED", label: "Not created" },
  { value: "UNMATCHED_ORPHAN", label: "Unmatched" },
  { value: "NAME_MISMATCH", label: "Name mismatch" },
  { value: "PAGE_BLEED", label: "Page bleed" },
  { value: "DUPLICATE_IN_PDF", label: "Duplicate" },
  { value: "ALREADY_SENT", label: "Already sent" },
  { value: "VAULT_LOCKED", label: "Vault locked" },
  { value: "CASE_PAUSED_OR_CLOSED", label: "Paused / closed" },
  { value: "NEEDS_MANUAL_REVIEW", label: "Manual review" },
  { value: "NO_CONTACTS", label: "No contacts" },
  { value: "WRONG_STAGE", label: "Wrong stage" },
  { value: "SKIPPED", label: "Skipped" },
];

function formatISTDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function BulkNoticeBatchDetailClient({ batchId }: { batchId: string }) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canBulkNotices = hasPermission("notices:bulk:send");

  const filterBarRef = useRef<HTMLDivElement>(null);
  const previewReqSeqRef = useRef(0);

  // Filter & pagination state
  const [matchStatusFilter, setMatchStatusFilter] = useState<
    "" | BulkNoticeMatchStatus
  >("");
  const [dispatchStatusFilter, setDispatchStatusFilter] = useState<
    "" | BulkNoticeDispatchStatus
  >("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);

  // Action states
  const [csvDownloading, setCsvDownloading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [skipBusyId, setSkipBusyId] = useState<string | null>(null);

  // Ephemeral slice preview drawer state (never persisted globally)
  const [previewItem, setPreviewItem] = useState<BulkNoticeItemResponse | null>(
    null
  );
  const [previewData, setPreviewData] =
    useState<BulkNoticePreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Manual case bind drawer state
  const [bindItem, setBindItem] = useState<BulkNoticeItemResponse | null>(null);
  const [caseSearch, setCaseSearch] = useState("");
  const [debouncedCaseSearch, setDebouncedCaseSearch] = useState("");
  const [caseOptions, setCaseOptions] = useState<CaseListItem[]>([]);
  const [caseSearchLoading, setCaseSearchLoading] = useState(false);
  const [caseSearchFailed, setCaseSearchFailed] = useState(false);
  const [targetCaseId, setTargetCaseId] = useState("");
  const [bindReason, setBindReason] = useState("");
  const [bindBtnStatus, setBindBtnStatus] = useState<ButtonStatus>("idle");
  const [bindError, setBindError] = useState<string | null>(null);

  // Debounce slice search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Debounce case search in manual bind drawer
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedCaseSearch(caseSearch.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [caseSearch]);

  // Primary batch query (automatically polls every 2.5s while in-flight)
  const {
    data: batch,
    isLoading: loadingBatch,
    isFetching: fetchingBatch,
    error: batchError,
    refetch: refetchBatch,
  } = useBulkNoticeBatch(batchId, canBulkNotices);

  const isInFlight = isBulkBatchInFlight(batch?.status);
  const isLocked = isBulkBatchLocked(batch?.status);

  const itemParams = useMemo(
    () => ({
      match_status: matchStatusFilter || undefined,
      dispatch_status: dispatchStatusFilter || undefined,
      search: debouncedSearch || undefined,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    }),
    [matchStatusFilter, dispatchStatusFilter, debouncedSearch, page]
  );

  const {
    data: itemsData,
    isLoading: loadingItems,
    isFetching: fetchingItems,
    error: itemsError,
    refetch: refetchItems,
  } = useBulkNoticeItems(
    batchId,
    itemParams,
    canBulkNotices && Boolean(batch),
    isInFlight
  );

  const patchMutation = usePatchBulkNoticeItem(batchId);

  // Load REGISTERED candidate cases when manual bind drawer is open
  useEffect(() => {
    if (!bindItem || !batch) return;
    if (HARD_NON_OVERRIDABLE_STATUSES.has(bindItem.match_status)) {
      setCaseOptions([]);
      setCaseSearchFailed(false);
      setCaseSearchLoading(false);
      return;
    }

    let cancelled = false;
    setCaseSearchLoading(true);
    setCaseSearchFailed(false);

    apiClient
      .get<CaseListResponse>("/cases", {
        params: {
          search: debouncedCaseSearch || undefined,
          status: "REGISTERED",
          claimant_org_id: batch.claimant_org_id ?? undefined,
          limit: 15,
          offset: 0,
        },
      })
      .then(({ data }) => {
        if (!cancelled) setCaseOptions(data.items ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          setCaseSearchFailed(true);
          setCaseOptions([]);
        }
      })
      .finally(() => {
        if (!cancelled) setCaseSearchLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bindItem, batch, debouncedCaseSearch]);

  if (!canBulkNotices) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You need the{" "}
          <span className="font-mono text-ink">notices:bulk:send</span>{" "}
          permission to review bulk mail-merge notice batches.
        </p>
        <Link href="/dashboard" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to overview
          </Button>
        </Link>
      </div>
    );
  }

  if (loadingBatch) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (batchError || !batch) {
    const parsed = batchError ? parseApiError(batchError) : null;
    return (
      <div className="space-y-4">
        <Link
          href="/bulk-notices"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to Bulk Notices</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Could not load notice batch"
          message={parsed?.message ?? "This bulk notice batch could not be found."}
          requestId={parsed && parsed.status >= 500 ? parsed.requestId : null}
          action={
            <button
              type="button"
              onClick={() => void refetchBatch()}
              className="font-semibold underline underline-offset-4 cursor-pointer"
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }

  const batchMeta = BATCH_STATUS_META[batch.status] ?? {
    label: batch.status,
    variant: "neutral" as const,
  };
  const splitMeta = SPLIT_MODE_META[batch.split_mode];
  const items = itemsData?.items ?? [];
  const totalItems = itemsData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const hasActiveFilters = Boolean(
    matchStatusFilter || dispatchStatusFilter || debouncedSearch
  );
  const canConfirm =
    !isInFlight &&
    !isLocked &&
    batch.status !== "FAILED" &&
    batch.ready_count > 0;

  async function handleCopySha() {
    try {
      await navigator.clipboard.writeText(batch!.master_sha256);
      toast.success("Master SHA-256 copied to clipboard.");
    } catch {
      toast.error("Could not copy hash. Select and copy manually.");
    }
  }

  async function handleDownloadCsv() {
    setCsvDownloading(true);
    try {
      const { blob, filename } = await bulkNoticesApi.downloadReportCsv(
        batch!.id,
        batch!.batch_code
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setCsvDownloading(false);
    }
  }

  async function fetchSignedPreview(item: BulkNoticeItemResponse) {
    const reqId = ++previewReqSeqRef.current;
    setPreviewItem(item);
    setPreviewData(null);
    setPreviewError(null);
    setPreviewLoading(true);
    try {
      const res = await bulkNoticesApi.getItemPreview(batch!.id, item.id);
      if (previewReqSeqRef.current === reqId) {
        setPreviewData(res);
      }
    } catch (err) {
      if (previewReqSeqRef.current === reqId) {
        setPreviewError(parseApiError(err).message);
      }
    } finally {
      if (previewReqSeqRef.current === reqId) {
        setPreviewLoading(false);
      }
    }
  }

  function closePreview() {
    previewReqSeqRef.current += 1;
    setPreviewItem(null);
    setPreviewData(null);
    setPreviewError(null);
    setPreviewLoading(false);
  }

  function openBindDrawer(item: BulkNoticeItemResponse) {
    setBindItem(item);
    setCaseSearch(item.extracted_loan_id ?? item.extracted_case_no ?? "");
    setDebouncedCaseSearch(item.extracted_loan_id ?? item.extracted_case_no ?? "");
    setTargetCaseId(item.matched_case_id ?? "");
    setBindReason(item.manual_override_reason ?? "");
    setBindBtnStatus("idle");
    setBindError(null);
    setCaseSearchFailed(false);
  }

  function closeBindDrawer() {
    if (bindBtnStatus === "loading") return;
    setBindItem(null);
    setCaseOptions([]);
    setTargetCaseId("");
    setBindReason("");
    setBindError(null);
    setBindBtnStatus("idle");
  }

  async function handleToggleSkip(item: BulkNoticeItemResponse) {
    setSkipBusyId(item.id);
    try {
      await patchMutation.mutateAsync({
        itemId: item.id,
        payload: { is_skipped: !item.is_skipped },
      });
      toast.success(
        item.is_skipped
          ? `Slice #${item.slice_index} restored for review.`
          : `Slice #${item.slice_index} skipped from dispatch.`
      );
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setSkipBusyId(null);
    }
  }

  async function handleBindSubmit() {
    if (!bindItem) return;
    const cleanId = targetCaseId.trim();
    const cleanReason = bindReason.trim();
    if (HARD_NON_OVERRIDABLE_STATUSES.has(bindItem.match_status)) {
      setBindError(
        `Cannot manually bind a slice flagged '${bindItem.match_status}'. Skip it and re-upload a corrected PDF.`
      );
      return;
    }
    if (!isValidUuid(cleanId)) {
      setBindError("Select a live case from search or enter a valid case UUID.");
      return;
    }
    if (cleanReason.length < 5) {
      setBindError("Enter a manual verification reason (at least 5 characters).");
      return;
    }

    setBindError(null);
    setBindBtnStatus("loading");
    try {
      await patchMutation.mutateAsync({
        itemId: bindItem.id,
        payload: {
          matched_case_id: cleanId,
          manual_override_reason: cleanReason,
        },
      });
      setBindBtnStatus("success");
      toast.success(`Slice #${bindItem.slice_index} verified and bound.`);
      setTimeout(() => {
        setBindItem(null);
        setBindBtnStatus("idle");
      }, 220);
    } catch (err) {
      setBindBtnStatus("idle");
      setBindError(parseApiError(err).message);
    }
  }

  function clearFilters() {
    setMatchStatusFilter("");
    setDispatchStatusFilter("");
    setSearchInput("");
    setDebouncedSearch("");
    setPage(0);
  }

  function handleIssueCardClick() {
    setDispatchStatusFilter("");
    setSearchInput("");
    setDebouncedSearch("");
    setPage(0);
    filterBarRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }

  const bindHardBlocked =
    bindItem !== null && HARD_NON_OVERRIDABLE_STATUSES.has(bindItem.match_status);

  return (
    <div className="space-y-6">
      {/* Breadcrumb Back Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link
          href="/bulk-notices"
          className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to Bulk Notices</span>
        </Link>

        {batch.folder_id && (
          <Link
            href={`/imports/folders/${batch.folder_id}`}
            className="inline-flex items-center gap-1.5 font-medium text-gold-hover hover:underline underline-offset-4"
          >
            <Folder strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>Open linked folder</span>
            <ArrowUpRight strokeWidth={1.5} className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {/* Batch Header Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-ink">
                {batch.batch_code}
              </span>
              <Badge variant={batchMeta.variant} size="sm" dot>
                {batchMeta.label}
              </Badge>
              <Badge variant="neutral" size="sm">
                Stage {String(batch.stage_no).padStart(2, "0")} · {batch.doc_type}
              </Badge>
              {batch.master_purged_at ? (
                <span
                  title={`Combined master PDF purged at ${formatISTDateTime(batch.master_purged_at)} IST (DPDP)`}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-800"
                >
                  <Lock strokeWidth={1.5} className="h-3 w-3" />
                  <span>Master purged</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[10.5px] text-ink-muted">
                  <FileText strokeWidth={1.5} className="h-3 w-3" />
                  <span>Master staged</span>
                </span>
              )}
            </div>

            <h1 className="truncate text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">
              {batch.master_file_name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
              <span>{batch.stage_label}</span>
              <span>·</span>
              <span>
                {splitMeta?.label ?? batch.split_mode}
                {batch.split_mode === "FIXED_ANCHOR_VERIFIED" &&
                batch.pages_per_doc
                  ? ` (${batch.pages_per_doc} pp/notice)`
                  : ""}
              </span>
              <span>·</span>
              <span className="tabular-nums">{batch.total_pages} pages</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                SHA-256: {formatShortSha256(batch.master_sha256)}
                <button
                  type="button"
                  onClick={() => void handleCopySha()}
                  aria-label="Copy full master SHA-256"
                  className="rounded p-0.5 text-ink-muted hover:text-gold-hover cursor-pointer"
                >
                  <Copy strokeWidth={1.5} className="h-3 w-3" />
                </button>
              </span>
              <span>·</span>
              <span className="tabular-nums">
                Uploaded {formatISTDate(batch.created_at)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              disabled={fetchingBatch || fetchingItems}
              onClick={() => {
                void refetchBatch();
                void refetchItems();
              }}
            >
              <RefreshCw
                strokeWidth={1.5}
                className={cn(
                  "h-3.5 w-3.5",
                  (fetchingBatch || fetchingItems) && "animate-spin text-gold-hover"
                )}
              />
              <span>Refresh</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={csvDownloading || isInFlight}
              onClick={() => void handleDownloadCsv()}
            >
              <Download strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>{csvDownloading ? "Exporting…" : "CSV report"}</span>
            </Button>

            {!isLocked && (
              <Button
                size="sm"
                disabled={!canConfirm}
                title={
                  canConfirm
                    ? "Open Gate 2 Confirm & Dispatch drawer"
                    : "Wait for splitting to finish and ensure at least 1 READY slice exists"
                }
                onClick={() => setConfirmOpen(true)}
              >
                <Send strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>
                  Confirm &amp; dispatch ({batch.ready_count})
                </span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Live Polling Banner */}
      {isInFlight && (
        <section className="rounded-2xl border border-gold/40 bg-gold-soft/45 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <p className="font-semibold text-ink">
                {batch.status === "DISPATCHING"
                  ? "Gate 2 running: promoting verified PDF slices into Case Vaults and queueing notices…"
                  : "Gate 1 running: splitting master PDF and verifying Loan IDs, names & page boundaries…"}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                {batch.job
                  ? `${batch.job.processed_count} / ${batch.job.total_count || "?"} processed`
                  : "Waiting for worker pickup"}{" "}
                · Refreshing automatically every 2.5s
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-gold-hover">
              {batch.job?.progress_pct ?? 0}%
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface/80">
            <div
              style={{
                width: `${Math.max(5, Math.min(100, batch.job?.progress_pct ?? 5))}%`,
              }}
              className="h-full rounded-full bg-gold transition-[width] duration-300"
            />
          </div>
        </section>
      )}

      {/* Failed Batch Error Banner */}
      {batch.status === "FAILED" && batch.error_message && (
        <AlertBanner
          variant="error"
          title="Batch processing failed"
          message={batch.error_message}
        />
      )}

      {/* Completed / Partial Outcome Banner */}
      {(batch.status === "COMPLETED" || batch.status === "PARTIAL") && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 text-xs",
            batch.status === "COMPLETED"
              ? "border-emerald-200 bg-emerald-50/75 text-emerald-950"
              : "border-amber-200 bg-amber-50/75 text-amber-950"
          )}
        >
          <div className="flex items-start gap-2.5">
            {batch.status === "COMPLETED" ? (
              <CheckCircle2
                strokeWidth={1.5}
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              />
            ) : (
              <AlertTriangle
                strokeWidth={1.5}
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              />
            )}
            <div>
              <p className="font-semibold">
                {batch.status === "COMPLETED"
                  ? "Batch dispatched & vaulted"
                  : "Batch partially dispatched"}
              </p>
              <p className="mt-0.5 text-[11px] opacity-90">
                <span className="tabular-nums font-medium">
                  {batch.dispatched_count}
                </span>{" "}
                dispatched ·{" "}
                <span className="tabular-nums font-medium">
                  {batch.failed_count}
                </span>{" "}
                failed ·{" "}
                <span className="tabular-nums font-medium">
                  {batch.skipped_count}
                </span>{" "}
                skipped
                {batch.channels.length > 0
                  ? ` · Channels: ${batch.channels.join(", ")}`
                  : ""}
                {batch.template_code ? ` · Template: ${batch.template_code}` : ""}
              </p>
            </div>
          </div>
          {batch.confirmed_at && (
            <span className="text-[11px] tabular-nums opacity-85">
              Confirmed {formatISTDateTime(batch.confirmed_at)} IST
            </span>
          )}
        </div>
      )}

      {/* 6-KPI Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:grid-cols-3 sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-6">
        <button
          type="button"
          onClick={clearFilters}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 cursor-pointer",
            !hasActiveFilters && "bg-gold-soft/25"
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Total slices
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
            {batch.total_slices}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setMatchStatusFilter("READY");
            setDispatchStatusFilter("");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 cursor-pointer",
            matchStatusFilter === "READY" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Ready
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-700">
            {batch.ready_count}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setMatchStatusFilter("CASE_NOT_CREATED");
            setDispatchStatusFilter("");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 cursor-pointer",
            matchStatusFilter === "CASE_NOT_CREATED" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Not created
          </p>
          <p
            className={cn(
              "mt-1 text-2xl font-semibold tabular-nums",
              batch.not_created_count > 0 ? "text-amber-700" : "text-ink"
            )}
          >
            {batch.not_created_count}
          </p>
        </button>

        <button
          type="button"
          onClick={handleIssueCardClick}
          className="bg-surface p-4 text-left transition-colors hover:bg-canvas/70 cursor-pointer"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Issues
          </p>
          <p
            className={cn(
              "mt-1 text-2xl font-semibold tabular-nums",
              batch.issue_count > 0 ? "text-red-700" : "text-ink"
            )}
          >
            {batch.issue_count}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setMatchStatusFilter("SKIPPED");
            setDispatchStatusFilter("");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 cursor-pointer",
            matchStatusFilter === "SKIPPED" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Skipped
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-muted">
            {batch.skipped_count}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setMatchStatusFilter("");
            setDispatchStatusFilter(
              batch.failed_count > 0 ? "FAILED" : "DISPATCHED"
            );
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 cursor-pointer",
            (dispatchStatusFilter === "DISPATCHED" ||
              dispatchStatusFilter === "FAILED") &&
              "bg-gold-soft/35"
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Dispatched / Fail
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
            <span className="text-emerald-700">{batch.dispatched_count}</span>
            <span className="mx-1 text-base font-normal text-ink-muted">/</span>
            <span
              className={
                batch.failed_count > 0 ? "text-red-700" : "text-ink-muted"
              }
            >
              {batch.failed_count}
            </span>
          </p>
        </button>
      </section>

      {/* Slices Verification Table Card */}
      <section
        ref={filterBarRef}
        className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft"
      >
        {/* Filter Bar */}
        <div className="space-y-3 border-b border-border px-4 py-3.5 sm:px-5">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Loan ID, Case No, or error…"
                className="h-9 w-full rounded-full border border-border bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted/75 outline-none focus:border-gold focus:bg-surface"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter slices by dispatch status"
                value={dispatchStatusFilter}
                onChange={(e) => {
                  setDispatchStatusFilter(
                    e.target.value as "" | BulkNoticeDispatchStatus
                  );
                  setPage(0);
                }}
                className="h-9 rounded-full border border-border bg-canvas px-3 text-xs font-medium text-ink outline-none focus:border-gold focus:bg-surface"
              >
                <option value="">All dispatch states</option>
                <option value="PENDING">Pending</option>
                <option value="DISPATCHED">Dispatched</option>
                <option value="FAILED">Failed</option>
                <option value="SKIPPED">Skipped</option>
              </select>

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
          </div>

          <div
            data-lenis-prevent
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {MATCH_STATUS_FILTER_PILLS.map((pill) => {
              const active = matchStatusFilter === pill.value;
              return (
                <button
                  key={pill.value || "all"}
                  type="button"
                  onClick={() => {
                    setMatchStatusFilter(pill.value);
                    setPage(0);
                  }}
                  className={cn(
                    "whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                    active
                      ? "border-gold/55 bg-gold-soft text-ink"
                      : "border-border bg-canvas/65 text-ink-muted hover:border-gold/40 hover:text-ink"
                  )}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {itemsError && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load PDF slices"
              message={parseApiError(itemsError).message}
              action={
                <button
                  type="button"
                  onClick={() => void refetchItems()}
                  className="font-semibold underline cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          </div>
        )}

        {loadingItems ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center text-xs text-ink-muted">
            {isInFlight
              ? "Slices are being generated and verified. They will appear here automatically."
              : hasActiveFilters
                ? "No slices match your current filter."
                : "No PDF slices recorded for this batch."}
          </div>
        ) : (
          <div
            data-lenis-prevent
            className={cn(
              "overflow-x-auto transition-opacity",
              fetchingItems && "opacity-80"
            )}
          >
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Slice &amp; Pages</th>
                  <th className="px-4 py-3">Extracted ID</th>
                  <th className="px-4 py-3">DB Case Check</th>
                  <th className="px-4 py-3">Borrower Contacts</th>
                  <th className="px-4 py-3">Verification &amp; Dispatch</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80 align-top">
                {items.map((item) => {
                  const mMeta = MATCH_STATUS_META[item.match_status] ?? {
                    label: item.match_status,
                    variant: "neutral" as const,
                    hint: "",
                  };
                  const dMeta = DISPATCH_STATUS_META[item.dispatch_status] ?? {
                    label: item.dispatch_status,
                    variant: "neutral" as const,
                  };
                  const isHardBlocked = HARD_NON_OVERRIDABLE_STATUSES.has(
                    item.match_status
                  );
                  const canBind = canManuallyBindSlice(
                    item.match_status,
                    batch.status
                  );
                  const isSkippingThis = skipBusyId === item.id;
                  const visibleWarnings = item.warnings.filter(
                    (w) => !w.startsWith("PRE_SKIP_STATUS:")
                  );

                  return (
                    <tr
                      key={item.id}
                      className={cn(
                        "transition-colors hover:bg-canvas/60",
                        item.is_skipped && "opacity-65"
                      )}
                    >
                      {/* Slice & Pages */}
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <p className="font-mono text-xs font-semibold text-ink tabular-nums">
                          #{item.slice_index}
                        </p>
                        <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                          pp. {item.page_start}–{item.page_end}
                        </p>
                        <p className="mt-0.5 text-[10.5px] tabular-nums text-ink-muted">
                          {formatSliceBytes(item.slice_bytes)}
                        </p>
                        <p
                          title={item.slice_sha256}
                          className="mt-0.5 font-mono text-[10px] text-ink-muted/80"
                        >
                          {formatShortSha256(item.slice_sha256)}
                        </p>
                      </td>

                      {/* Extracted ID */}
                      <td className="max-w-[200px] px-4 py-3.5">
                        <p className="font-mono text-[11.5px] font-semibold text-ink">
                          {item.extracted_loan_id || "—"}
                        </p>
                        {item.extracted_case_no && (
                          <p className="mt-0.5 font-mono text-[10.5px] text-ink-muted">
                            {item.extracted_case_no}
                          </p>
                        )}
                        {item.extracted_text_snippet && (
                          <p
                            title={item.extracted_text_snippet}
                            className="mt-1 line-clamp-2 text-[10.5px] text-ink-muted/85"
                          >
                            {item.extracted_text_snippet}
                          </p>
                        )}
                      </td>

                      {/* DB Case Check */}
                      <td className="max-w-[210px] px-4 py-3.5">
                        {item.case_created && item.matched_case_id ? (
                          <div className="space-y-0.5">
                            <Link
                              href={`/cases/${item.matched_case_id}`}
                              className="inline-flex items-center gap-1 font-mono text-[11.5px] font-semibold text-ink hover:text-gold-hover"
                            >
                              <span>{item.matched_case_no ?? "View case"}</span>
                              <ArrowUpRight
                                strokeWidth={1.5}
                                className="h-3 w-3"
                              />
                            </Link>
                            {item.matched_case_loan_id && (
                              <p className="font-mono text-[10.5px] text-ink-muted">
                                {item.matched_case_loan_id}
                              </p>
                            )}
                            <p className="text-[10.5px] text-ink-muted">
                              {item.matched_case_status ?? "—"}
                              {item.matched_case_stage != null
                                ? ` · Stage ${String(
                                    item.matched_case_stage
                                  ).padStart(2, "0")}`
                                : ""}
                            </p>
                          </div>
                        ) : item.staged_import_batch_code ? (
                          <div className="space-y-1">
                            <Badge variant="warning" size="sm">
                              Not created (staged)
                            </Badge>
                            <p className="font-mono text-[10.5px] text-ink-muted">
                              {item.staged_import_batch_code}
                              {item.staged_import_row_number
                                ? ` · row #${item.staged_import_row_number}`
                                : ""}
                            </p>
                          </div>
                        ) : (
                          <Badge variant="neutral" size="sm">
                            No live case
                          </Badge>
                        )}
                      </td>

                      {/* Borrower Contacts (Email vs Phone routed separately) */}
                      <td className="max-w-[230px] px-4 py-3.5">
                        {item.borrower_name && (
                          <p className="mb-1 truncate font-medium text-ink">
                            {item.borrower_name}
                          </p>
                        )}
                        {item.borrower_emails.length === 0 &&
                        item.borrower_phones.length === 0 ? (
                          <span className="text-[10.5px] text-amber-700">
                            {item.case_created
                              ? "No valid digital contacts"
                              : "—"}
                          </span>
                        ) : (
                          <div className="space-y-1">
                            {item.borrower_emails.map((email) => (
                              <div
                                key={email}
                                className="flex items-center gap-1 text-[10.5px] text-ink-muted"
                              >
                                <Mail
                                  strokeWidth={1.5}
                                  className="h-3 w-3 shrink-0 text-gold-hover"
                                />
                                <span className="truncate">{email}</span>
                              </div>
                            ))}
                            {item.borrower_phones.map((phone) => (
                              <div
                                key={phone}
                                className="flex items-center gap-1 text-[10.5px] text-ink-muted"
                              >
                                <Phone
                                  strokeWidth={1.5}
                                  className="h-3 w-3 shrink-0 text-emerald-700"
                                />
                                <span className="tabular-nums">{phone}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* Status, Warnings & Errors */}
                      <td className="max-w-[280px] px-4 py-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span title={mMeta.hint}>
                            <Badge variant={mMeta.variant} size="sm" dot>
                              {mMeta.label}
                            </Badge>
                          </span>
                          {(item.dispatch_status !== "PENDING" || isLocked) && (
                            <Badge variant={dMeta.variant} size="sm">
                              {dMeta.label}
                            </Badge>
                          )}
                        </div>

                        {visibleWarnings.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {visibleWarnings.map((w) => (
                              <span
                                key={w}
                                className="rounded border border-amber-200 bg-amber-50/75 px-1.5 py-0.5 text-[10px] font-medium text-amber-900"
                              >
                                {formatBulkNoticeWarning(w)}
                              </span>
                            ))}
                          </div>
                        )}

                        {item.error_message && (
                          <p className="text-[10.5px] leading-relaxed text-red-700">
                            {item.error_message}
                          </p>
                        )}

                        {item.manual_override_reason && (
                          <p className="text-[10.5px] italic text-ink-muted">
                            Override: {item.manual_override_reason}
                          </p>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void fetchSignedPreview(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-gold/55 hover:text-gold-hover cursor-pointer"
                          >
                            <Eye strokeWidth={1.5} className="h-3.5 w-3.5" />
                            <span>Preview PDF</span>
                          </button>

                          {!isLocked && !isInFlight && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!canBind}
                                title={
                                  isHardBlocked
                                    ? "Hard-blocked: skip this slice and re-upload a corrected PDF"
                                    : "Manually verify and bind this slice to a live case"
                                }
                                onClick={() => openBindDrawer(item)}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors",
                                  canBind
                                    ? "border-border bg-surface text-ink hover:border-gold/55 hover:text-gold-hover cursor-pointer"
                                    : "cursor-not-allowed border-border/60 bg-canvas text-ink-muted/50"
                                )}
                              >
                                <Link2
                                  strokeWidth={1.5}
                                  className="h-3 w-3"
                                />
                                <span>Bind</span>
                              </button>

                              <button
                                type="button"
                                disabled={isSkippingThis}
                                onClick={() => void handleToggleSkip(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink disabled:opacity-50 cursor-pointer"
                              >
                                {item.is_skipped ? (
                                  <>
                                    <Undo2
                                      strokeWidth={1.5}
                                      className="h-3 w-3"
                                    />
                                    <span>Unskip</span>
                                  </>
                                ) : (
                                  <>
                                    <SkipForward
                                      strokeWidth={1.5}
                                      className="h-3 w-3"
                                    />
                                    <span>Skip</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-border bg-canvas/55 px-5 py-3 text-xs text-ink-muted">
          <span className="tabular-nums">
            Showing {totalItems === 0 ? 0 : page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, totalItems)} of {totalItems}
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

      {/* On-Demand Slice PDF Preview Drawer */}
      <Modal
        open={previewItem !== null}
        onClose={closePreview}
        variant="drawer"
        title={
          previewItem
            ? `Slice #${previewItem.slice_index} · pp. ${previewItem.page_start}–${previewItem.page_end}`
            : "Slice preview"
        }
        subtitle={
          previewItem
            ? `Extracted ID: ${previewItem.extracted_loan_id || previewItem.extracted_case_no || "None"} · ${formatSliceBytes(previewItem.slice_bytes)}`
            : undefined
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={previewLoading || !previewItem}
              onClick={() => previewItem && void fetchSignedPreview(previewItem)}
            >
              <RefreshCw
                strokeWidth={1.5}
                className={cn(
                  "h-3.5 w-3.5",
                  previewLoading && "animate-spin"
                )}
              />
              <span>Refresh link</span>
            </Button>

            <div className="flex items-center gap-2">
              {previewData && (
                <a
                  href={previewData.signed_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gold/50 bg-gold-soft px-3.5 text-xs font-semibold text-ink hover:bg-gold-soft/80"
                >
                  <ExternalLink strokeWidth={1.5} className="h-3.5 w-3.5" />
                  <span>Open in new tab</span>
                </a>
              )}
              <Button variant="secondary" size="sm" onClick={closePreview}>
                Close
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          {previewData && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3 py-2 text-[11px] text-ink-muted">
              <span className="font-mono">
                SHA-256: {formatShortSha256(previewData.sha256_hash)}
              </span>
              <span className="tabular-nums">
                Signed link expires in {previewData.expires_in_seconds}s
              </span>
            </div>
          )}

          {previewLoading && (
            <Skeleton className="h-[64vh] w-full rounded-xl" />
          )}

          {previewError && (
            <AlertBanner
              variant="error"
              title="Could not generate preview link"
              message={previewError}
            />
          )}

          {!previewLoading && !previewError && previewData && (
            <iframe
              src={previewData.signed_url}
              title={`Notice slice ${previewItem?.slice_index ?? ""}`}
              className="h-[64vh] w-full rounded-xl border border-border bg-canvas"
            />
          )}
        </div>
      </Modal>

      {/* Manual Case Bind Drawer */}
      <Modal
        open={bindItem !== null}
        onClose={closeBindDrawer}
        variant="drawer"
        title={
          bindItem
            ? `Manually bind slice #${bindItem.slice_index}`
            : "Manually bind slice"
        }
        subtitle={
          bindItem
            ? `Pages ${bindItem.page_start}–${bindItem.page_end} · Requires a verified live REGISTERED case and audit reason.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={bindBtnStatus === "loading"}
              onClick={closeBindDrawer}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={bindBtnStatus}
              disabled={bindHardBlocked}
              loadingText="Saving…"
              successText="Bound"
              onClick={() => void handleBindSubmit()}
            >
              <Link2 strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Save binding</span>
            </Button>
          </>
        }
      >
        {bindItem && (
          <div className="space-y-4 text-xs">
            {bindHardBlocked && (
              <AlertBanner
                variant="error"
                title="Manual binding blocked"
                message={`Slices flagged '${bindItem.match_status}' cannot be manually overridden to prevent wrong-borrower leaks. Skip this slice and re-upload a corrected PDF.`}
              />
            )}

            {bindError && (
              <AlertBanner
                variant="error"
                title="Could not bind slice"
                message={bindError}
              />
            )}

            <div className="space-y-1 rounded-xl border border-border bg-canvas/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-ink">
                  Extracted: {bindItem.extracted_loan_id || bindItem.extracted_case_no || "None"}
                </span>
                <Badge
                  variant={MATCH_STATUS_META[bindItem.match_status]?.variant ?? "neutral"}
                  size="sm"
                >
                  {MATCH_STATUS_META[bindItem.match_status]?.label ?? bindItem.match_status}
                </Badge>
              </div>
              {bindItem.error_message && (
                <p className="text-[11px] text-red-700">{bindItem.error_message}</p>
              )}
              <button
                type="button"
                onClick={() => void fetchSignedPreview(bindItem)}
                className="mt-1 inline-flex items-center gap-1 font-medium text-gold-hover underline underline-offset-4 cursor-pointer"
              >
                <Eye strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Open PDF preview to verify borrower identity</span>
              </button>
            </div>

            {!bindHardBlocked && (
              <>
                <div className="space-y-2">
                  <Input
                    label="Search live REGISTERED cases"
                    placeholder="Type Loan ID, Case No, or borrower title…"
                    value={caseSearch}
                    onChange={(e) => setCaseSearch(e.target.value)}
                  />

                  {caseSearchLoading ? (
                    <Skeleton className="h-24 w-full rounded-xl" />
                  ) : caseSearchFailed ? (
                    <p className="text-[11px] text-amber-700">
                      Could not search live cases. Paste the target Case UUID below.
                    </p>
                  ) : caseOptions.length === 0 ? (
                    <p className="text-[11px] text-ink-muted">
                      No matching REGISTERED cases found in this org scope.
                    </p>
                  ) : (
                    <div className="max-h-56 divide-y divide-border/80 overflow-y-auto rounded-xl border border-border bg-surface">
                      {caseOptions.map((c) => {
                        const selected = targetCaseId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setTargetCaseId(c.id)}
                            className={cn(
                              "flex w-full items-start justify-between gap-2 px-3 py-2.5 text-left transition-colors cursor-pointer",
                              selected
                                ? "bg-gold-soft/45"
                                : "hover:bg-canvas/70"
                            )}
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-[11px] font-semibold text-ink">
                                {c.case_no ?? c.id}
                                {c.loan_id ? ` · ${c.loan_id}` : ""}
                              </p>
                              <p className="truncate text-[11px] text-ink-muted">
                                {c.title}
                              </p>
                            </div>
                            <span className="shrink-0 text-[10px] tabular-nums text-ink-muted">
                              Stage {String(c.current_stage).padStart(2, "0")}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <Input
                  label="Target Case UUID *"
                  placeholder="Paste Case UUID"
                  value={targetCaseId}
                  onChange={(e) => setTargetCaseId(e.target.value)}
                  className="font-mono text-xs"
                />

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    Manual override reason (audit trail) *
                  </label>
                  <textarea
                    rows={3}
                    value={bindReason}
                    onChange={(e) => setBindReason(e.target.value)}
                    placeholder="e.g., Scanned PDF verified manually against borrower name and loan agreement number on page 1."
                    className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
                  />
                  <p className="mt-1 text-[10.5px] text-ink-muted">
                    Minimum 5 characters. Recorded permanently in the batch audit log.
                  </p>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Gate 2 Confirm & Dispatch Modal */}
      <ConfirmBulkDispatchModal
        open={confirmOpen}
        batch={batch}
        onClose={() => setConfirmOpen(false)}
        onConfirmed={() => {
          setConfirmOpen(false);
          void refetchBatch();
          void refetchItems();
        }}
      />
    </div>
  );
}