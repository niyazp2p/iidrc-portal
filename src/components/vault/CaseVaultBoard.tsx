"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  Copy,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderLock,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { useJobStatus } from "@/hooks/useJobStatus";
import { useInvalidateVault, useVaultOverview } from "@/hooks/useVault";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { vaultApi } from "@/lib/api/vault";
import { EASE_SLEEK } from "@/lib/motion";
import { JOB_VIEW_PERMISSIONS } from "@/lib/navigation";
import { cn, formatFileSize, formatIST } from "@/lib/utils";
import { formatDocType, formatLockReason } from "@/lib/vault";
import { getStageMeta } from "@/lib/workflow";
import { useAuthStore } from "@/stores/authStore";
import { isJobActive } from "@/types/jobs";
import type { VaultDocumentResponse } from "@/types/vault";
import { VaultUploadModal } from "./VaultUploadModal";

export interface CaseVaultBoardProps {
  caseId: string;
  /** Optional external upload request triggered from WorkflowBoard. */
  uploadIntent?: { stageNo: number; docType: string; nonce: number } | null;
  onNeedsDeclaration?: () => void;
}

function CopyHashChip({ hash }: { hash: string }) {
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
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy SHA-256 fingerprint.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy SHA-256 fingerprint: ${hash}`}
      className="inline-flex items-center gap-1 rounded-md border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
    >
      {copied ? (
        <Check strokeWidth={1.9} className="h-2.5 w-2.5 text-emerald-600" />
      ) : (
        <Copy strokeWidth={1.5} className="h-2.5 w-2.5" />
      )}
      <span>{copied ? "Copied" : `${hash.slice(0, 8)}…`}</span>
    </button>
  );
}

export function CaseVaultBoard({
  caseId,
  uploadIntent = null,
  onNeedsDeclaration,
}: CaseVaultBoardProps) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const hasAnyRole = useAuthStore((s) => s.hasRole);
  const invalidateVault = useInvalidateVault();

  const canUpload = hasPermission("vault:docs:upload");
  const canVerify = hasPermission("vault:docs:verify");
  const canPollJobs = hasAnyPermission(...JOB_VIEW_PERMISSIONS);
  const isStaff = hasAnyRole("SUPER_ADMIN", "ADMIN", "CASE_MANAGER");

  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<number | "all">("all");
  const [visFilter, setVisFilter] = useState<
    "all" | "SHARED_WITH_PARTIES" | "INTERNAL_ONLY"
  >("all");

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [modalStageNo, setModalStageNo] = useState(1);
  const [modalDocType, setModalDocType] = useState("EVIDENCE");
  const [addendumParent, setAddendumParent] =
    useState<VaultDocumentResponse | null>(null);

  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyMap, setVerifyMap] = useState<Record<string, boolean>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{
    err: ApiError;
    doc?: VaultDocumentResponse;
  } | null>(null);

  const [verifyAllTaskId, setVerifyAllTaskId] = useState<string | null>(null);
  const [queueingVerifyAll, setQueueingVerifyAll] = useState(false);

  const { data: vault, isLoading, error, refetch } = useVaultOverview(caseId);

  const verifyAllJob = useJobStatus({
    taskId: verifyAllTaskId,
    enabled: Boolean(verifyAllTaskId && canPollJobs),
  });

  // React to upload shortcuts coming from WorkflowBoard
  useEffect(() => {
    if (!uploadIntent || !canUpload) return;
    setAddendumParent(null);
    setModalStageNo(uploadIntent.stageNo);
    setModalDocType(uploadIntent.docType);
    setUploadModalOpen(true);
  }, [uploadIntent, canUpload]);

  // Auto-reset delete confirmation after 4 seconds
  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = setTimeout(() => setConfirmDeleteId(null), 4000);
    return () => clearTimeout(t);
  }, [confirmDeleteId]);

  const stageDocCounts = useMemo(() => {
    const map = new Map<number, number>();
    if (!vault) return map;
    for (const g of vault.stages) {
      if (g.documents.length > 0) map.set(g.stage_no, g.documents.length);
    }
    return map;
  }, [vault]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    if (!vault) return [];
    return vault.stages
      .filter((group) => stageFilter === "all" || group.stage_no === stageFilter)
      .map((group) => ({
        ...group,
        documents: group.documents.filter((doc) => {
          if (visFilter !== "all" && doc.visibility !== visFilter) return false;
          if (!normalizedQuery) return true;
          const haystack = `${doc.original_filename} ${formatDocType(doc.doc_type)} ${doc.doc_type}`.toLowerCase();
          return haystack.includes(normalizedQuery);
        }),
      }))
      .filter((group) => group.documents.length > 0);
  }, [vault, stageFilter, visFilter, normalizedQuery]);

  const hasActiveFilters = Boolean(
    normalizedQuery || stageFilter !== "all" || visFilter !== "all"
  );

  function resetFilters() {
    setSearchQuery("");
    setStageFilter("all");
    setVisFilter("all");
  }

  function openNewUpload(stageNo = 1, docType = "EVIDENCE") {
    setAddendumParent(null);
    setModalStageNo(stageNo);
    setModalDocType(docType);
    setUploadModalOpen(true);
  }

  function openAddendum(doc: VaultDocumentResponse) {
    setActionError(null);
    setAddendumParent(doc);
    setModalStageNo(doc.stage_no);
    setModalDocType(doc.doc_type);
    setUploadModalOpen(true);
  }

  async function handlePreview(doc: VaultDocumentResponse) {
    setActionError(null);
    setPreviewingId(doc.id);
    try {
      const res = await vaultApi.previewDocument(doc.id);
      if (typeof window !== "undefined") {
        window.open(res.signed_url, "_blank", "noopener,noreferrer");
      }
      toast.success("Opened signed preview.");
    } catch (err) {
      setActionError({ err: parseApiError(err), doc });
    } finally {
      setPreviewingId(null);
    }
  }

  async function handleVerify(doc: VaultDocumentResponse) {
    setActionError(null);
    setVerifyingId(doc.id);
    try {
      const res = await vaultApi.verifyDocument(doc.id);
      setVerifyMap((prev) => ({ ...prev, [doc.id]: res.valid }));
      if (res.valid) {
        toast.success(`SHA-256 verified (${formatFileSize(res.bytes_checked)}).`);
      } else {
        toast.error("Integrity mismatch detected for this document.");
      }
    } catch (err) {
      setActionError({ err: parseApiError(err), doc });
    } finally {
      setVerifyingId(null);
    }
  }

  async function handleVerifyAll() {
    setActionError(null);
    setQueueingVerifyAll(true);
    try {
      const res = await vaultApi.verifyAll(caseId);
      setVerifyAllTaskId(res.celery_task_id);
      toast.success("Vault integrity check queued.");
    } catch (err) {
      setActionError({ err: parseApiError(err) });
    } finally {
      setQueueingVerifyAll(false);
    }
  }

  async function handleDelete(doc: VaultDocumentResponse) {
    if (confirmDeleteId !== doc.id) {
      setConfirmDeleteId(doc.id);
      return;
    }

    setActionError(null);
    setDeletingId(doc.id);
    setConfirmDeleteId(null);

    try {
      const res = await vaultApi.deleteDocument(doc.id);
      invalidateVault(caseId);
      toast.success(res.message);
    } catch (err) {
      setActionError({ err: parseApiError(err), doc });
    } finally {
      setDeletingId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-18 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    const apiErr = parseApiError(error);
    return (
      <AlertBanner
        variant={apiErr.isNeutralityGate ? "warning" : "error"}
        title={
          apiErr.isNeutralityGate
            ? "Section 12(1) declaration required"
            : "Could not load Case Vault"
        }
        message={apiErr.message}
        requestId={apiErr.status >= 500 ? apiErr.requestId : null}
        action={
          apiErr.isNeutralityGate && onNeedsDeclaration ? (
            <button
              type="button"
              onClick={onNeedsDeclaration}
              className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
            >
              Open Arbitrator &amp; neutrality tab
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
            >
              Retry
            </button>
          )
        }
      />
    );
  }

  if (!vault) return null;

  const isLocked = vault.is_locked;
  const activeBatchJob = verifyAllJob.data;
  const isBatchRunning =
    Boolean(verifyAllTaskId) &&
    canPollJobs &&
    (!activeBatchJob || isJobActive(activeBatchJob.status));

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-canvas/65 p-4 sm:flex-row sm:items-center sm:px-5">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
              isLocked
                ? "border-border bg-[#111214] text-white"
                : "border-gold/30 bg-gold-soft text-gold-hover"
            )}
          >
            {isLocked ? (
              <Lock strokeWidth={1.7} className="h-4 w-4" />
            ) : (
              <FolderLock strokeWidth={1.65} className="h-4.5 w-4.5" />
            )}
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-ink tabular-nums">
                {vault.total_documents}{" "}
                {vault.total_documents === 1 ? "document" : "documents"}
              </span>
              {isLocked ? (
                <Badge variant="dark" size="sm">
                  <Lock strokeWidth={1.6} className="h-3 w-3" />
                  <span>Locked</span>
                </Badge>
              ) : (
                <Badge variant="success" size="sm" dot>
                  Writable
                </Badge>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              {isLocked
                ? `${formatLockReason(vault.lock_reason)}. Uploads and deletions are permanently disabled.`
                : "Files are fingerprinted and protected once viewed by an opposing party or Arbitrator."}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {canVerify && vault.total_documents > 0 && (
            <Button
              variant="secondary"
              size="sm"
              loading={queueingVerifyAll || isBatchRunning}
              loadingText="Checking…"
              onClick={() => void handleVerifyAll()}
            >
              <ShieldCheck strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>Verify all</span>
            </Button>
          )}
          {canUpload && !isLocked && (
            <Button
              size="sm"
              onClick={() =>
                openNewUpload(stageFilter === "all" ? 1 : stageFilter, "EVIDENCE")
              }
            >
              <Upload strokeWidth={1.65} className="h-3.5 w-3.5" />
              <span>Upload document</span>
            </Button>
          )}
        </div>
      </div>

      {/* Background verify-all status */}
      {verifyAllTaskId && canPollJobs && activeBatchJob && (
        <div className="space-y-2">
          <AlertBanner
            variant={
              activeBatchJob.status === "FAILED"
                ? "error"
                : activeBatchJob.status === "PARTIAL"
                  ? "warning"
                  : activeBatchJob.status === "COMPLETED"
                    ? "success"
                    : "info"
            }
            title={
              activeBatchJob.status === "COMPLETED"
                ? "All documents verified"
                : activeBatchJob.status === "PARTIAL"
                  ? "Integrity mismatch found"
                  : activeBatchJob.status === "FAILED"
                    ? "Batch verification failed"
                    : `Verifying Case Vault (${activeBatchJob.progress_pct}%)`
            }
            message={
              activeBatchJob.status === "FAILED"
                ? activeBatchJob.last_error ??
                  "The verification worker encountered an error."
                : activeBatchJob.status === "PARTIAL"
                  ? "One or more documents did not match their stored SHA-256 fingerprint. Inspect individual files below."
                  : activeBatchJob.status === "COMPLETED"
                    ? "Every checked file matched its stored SHA-256 fingerprint."
                    : "Comparing stored SHA-256 fingerprints against Vault bytes…"
            }
            onDismiss={
              !isJobActive(activeBatchJob.status)
                ? () => setVerifyAllTaskId(null)
                : undefined
            }
          />
          {isJobActive(activeBatchJob.status) && (
            <div className="h-1.5 overflow-hidden rounded-full bg-border/80">
              <motion.div
                initial={false}
                animate={{ width: `${activeBatchJob.progress_pct}%` }}
                transition={{ duration: 0.3, ease: EASE_SLEEK }}
                className="h-full rounded-full bg-gold"
              />
            </div>
          )}
        </div>
      )}

      {/* Action error banner */}
      {actionError && (
        <AlertBanner
          variant={
            actionError.err.code === "DOCUMENT_ALREADY_VIEWED" ||
            actionError.err.isNeutralityGate
              ? "warning"
              : actionError.err.isVaultLocked
                ? "locked"
                : "error"
          }
          title={
            actionError.err.code === "DOCUMENT_ALREADY_VIEWED"
              ? "Cannot delete viewed document"
              : actionError.err.isVaultLocked
                ? "Vault is locked"
                : actionError.err.isNeutralityGate
                  ? "Section 12(1) declaration required"
                  : "Action failed"
          }
          message={actionError.err.message}
          requestId={
            actionError.err.status >= 500 ? actionError.err.requestId : null
          }
          onDismiss={() => setActionError(null)}
          action={
            actionError.err.code === "DOCUMENT_ALREADY_VIEWED" &&
            actionError.doc &&
            canUpload &&
            !isLocked ? (
              <button
                type="button"
                onClick={() => openAddendum(actionError.doc!)}
                className="font-semibold text-ink underline decoration-gold underline-offset-4 cursor-pointer"
              >
                Upload addendum instead
              </button>
            ) : actionError.err.isNeutralityGate && onNeedsDeclaration ? (
              <button
                type="button"
                onClick={onNeedsDeclaration}
                className="font-semibold text-ink underline decoration-gold underline-offset-4 cursor-pointer"
              >
                Open Arbitrator &amp; neutrality tab
              </button>
            ) : undefined
          }
        />
      )}

      {/* Search, Stage & Visibility Filters */}
      {vault.total_documents > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                strokeWidth={1.6}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search filename or document type…"
                className="h-9 w-full rounded-full border border-border bg-canvas pl-8.5 pr-8 text-xs text-ink placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
                >
                  <X strokeWidth={1.75} className="h-3 w-3" />
                </button>
              )}
            </div>

            {isStaff && (
              <select
                aria-label="Filter by visibility"
                value={visFilter}
                onChange={(e) =>
                  setVisFilter(
                    e.target.value as
                      | "all"
                      | "SHARED_WITH_PARTIES"
                      | "INTERNAL_ONLY"
                  )
                }
                className="h-9 self-start rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold sm:self-auto"
              >
                <option value="all">All visibility</option>
                <option value="SHARED_WITH_PARTIES">Shared only</option>
                <option value="INTERNAL_ONLY">Internal only</option>
              </select>
            )}
          </div>

          <div
            data-lenis-prevent
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            <button
              type="button"
              onClick={() => setStageFilter("all")}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                stageFilter === "all"
                  ? "border-gold/50 bg-gold-soft text-ink"
                  : "border-border bg-surface text-ink-muted hover:text-ink"
              )}
            >
              All ({vault.total_documents})
            </button>
            {Array.from({ length: 11 }, (_, idx) => idx + 1).map((sNo) => {
              const count = stageDocCounts.get(sNo) ?? 0;
              if (count === 0 && stageFilter !== sNo) return null;
              return (
                <button
                  key={sNo}
                  type="button"
                  title={getStageMeta(sNo).title}
                  onClick={() => setStageFilter(sNo)}
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors cursor-pointer",
                    stageFilter === sNo
                      ? "border-gold/50 bg-gold-soft font-semibold text-ink"
                      : "border-border bg-surface text-ink-muted hover:text-ink"
                  )}
                >
                  S{String(sNo).padStart(2, "0")} · {count}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Document Groups */}
      {visibleGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-canvas/55 px-5 py-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-ink-muted">
            <FileText strokeWidth={1.5} className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            {vault.total_documents === 0
              ? "No documents uploaded yet"
              : "No documents match your filter"}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
            {vault.total_documents === 0
              ? "Upload loan agreements, notices, pleadings, or signed awards to unlock workflow milestones."
              : "Try clearing your search or selecting All stages."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {hasActiveFilters && (
              <Button size="sm" variant="secondary" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
            {vault.total_documents === 0 && canUpload && !isLocked && (
              <Button
                size="sm"
                onClick={() => openNewUpload(1, "LOAN_AGREEMENT")}
              >
                <Upload strokeWidth={1.65} className="h-3.5 w-3.5" />
                <span>Upload first document</span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleGroups.map((group) => (
            <section
              key={group.stage_no}
              className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft"
            >
              <div className="flex items-center justify-between border-b border-border bg-canvas/70 px-4 py-2.5 text-xs sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-ink">
                    Stage {String(group.stage_no).padStart(2, "0")}
                  </span>
                  <span className="truncate font-semibold text-ink">
                    {getStageMeta(group.stage_no).title}
                  </span>
                </div>
                <span className="shrink-0 rounded-full border border-border bg-surface px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-ink-muted">
                  {group.documents.length}
                </span>
              </div>

              <div className="divide-y divide-border/80">
                {group.documents.map((doc) => {
                  const verifyState = verifyMap[doc.id];
                  const isConfirmingDel = confirmDeleteId === doc.id;

                  return (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3.5 text-xs transition-colors hover:bg-canvas/50 lg:flex-row lg:items-center sm:px-5"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="mt-0.5 flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl border border-border bg-canvas text-gold-hover">
                          <FileText strokeWidth={1.6} className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-ink">
                              {doc.original_filename}
                            </span>
                            <Badge variant="gold" size="sm">
                              {formatDocType(doc.doc_type)}
                            </Badge>
                            {doc.version_no > 1 && (
                              <Badge variant="neutral" size="sm">
                                v{doc.version_no}
                              </Badge>
                            )}
                            {isStaff && (
                              <Badge
                                variant={
                                  doc.visibility === "INTERNAL_ONLY"
                                    ? "dark"
                                    : "neutral"
                                }
                                size="sm"
                              >
                                {doc.visibility === "INTERNAL_ONLY"
                                  ? "Internal"
                                  : "Shared"}
                              </Badge>
                            )}
                            {verifyState === true && (
                              <Badge variant="success" size="sm" dot>
                                Verified
                              </Badge>
                            )}
                            {verifyState === false && (
                              <Badge variant="danger" size="sm" dot>
                                Mismatch
                              </Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] tabular-nums text-ink-muted">
                            <span>{formatFileSize(doc.file_size_bytes)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatIST(doc.created_at)}</span>
                            <CopyHashChip hash={doc.sha256_hash} />
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-11.5 lg:pl-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={previewingId === doc.id}
                          loadingText="Opening…"
                          onClick={() => void handlePreview(doc)}
                        >
                          <ExternalLink
                            strokeWidth={1.6}
                            className="h-3.5 w-3.5"
                          />
                          <span>Preview</span>
                        </Button>

                        {canVerify && (
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={verifyingId === doc.id}
                            loadingText="Checking…"
                            onClick={() => void handleVerify(doc)}
                          >
                            {verifyState === false ? (
                              <ShieldAlert
                                strokeWidth={1.6}
                                className="h-3.5 w-3.5 text-red-600"
                              />
                            ) : (
                              <ShieldCheck
                                strokeWidth={1.6}
                                className="h-3.5 w-3.5"
                              />
                            )}
                            <span>Verify</span>
                          </Button>
                        )}

                        {canUpload && !isLocked && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openAddendum(doc)}
                          >
                            <FilePlus2
                              strokeWidth={1.6}
                              className="h-3.5 w-3.5"
                            />
                            <span>Addendum</span>
                          </Button>
                        )}

                        {canUpload && !isLocked && (
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant={isConfirmingDel ? "danger" : "ghost"}
                              size="sm"
                              loading={deletingId === doc.id}
                              onClick={() => void handleDelete(doc)}
                              className={
                                !isConfirmingDel
                                  ? "text-ink-muted hover:bg-red-50 hover:text-red-700"
                                  : undefined
                              }
                            >
                              <Trash2 strokeWidth={1.6} className="h-3.5 w-3.5" />
                              <span>
                                {isConfirmingDel ? "Confirm" : "Delete"}
                              </span>
                            </Button>
                            {isConfirmingDel && (
                              <button
                                type="button"
                                aria-label="Cancel delete"
                                onClick={() => setConfirmDeleteId(null)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink cursor-pointer"
                              >
                                <X strokeWidth={1.75} className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <VaultUploadModal
        open={uploadModalOpen}
        caseId={caseId}
        defaultStageNo={modalStageNo}
        defaultDocType={modalDocType}
        parentDoc={addendumParent}
        onClose={() => {
          setUploadModalOpen(false);
          setAddendumParent(null);
        }}
      />
    </div>
  );
}