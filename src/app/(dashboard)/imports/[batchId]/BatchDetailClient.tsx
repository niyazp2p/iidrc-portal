"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Archive,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  FolderArchive,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  RotateCcw,
  ScanSearch,
  Search,
  Send,
  Upload,
  UserPlus,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Checkbox,
  Input,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { ReasonModal } from "@/components/cases/ReasonModal";
import {
  useImportBatch,
  useImportRows,
  useInvalidateImports,
  useZipReport,
} from "@/hooks/useCaseImports";
import { useCaseManagersList } from "@/hooks/useCaseManagers";
import { useJobStatus } from "@/hooks/useJobStatus";
import { useArbitratorsList } from "@/hooks/usePlatformUsers";
import { caseImportsApi } from "@/lib/api/caseImports";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  BATCH_STATUS_META,
  isBatchInFlight,
  MAX_ZIP_UPLOAD_BYTES,
  MAX_ZIP_UPLOAD_MB,
  PDF_MATCH_STATUS_META,
  ROW_STATUS_META,
  ZIP_ARTIFACT_STATUS_META,
} from "@/lib/caseImports";
import { EASE_SLEEK } from "@/lib/motion";
import { JOB_VIEW_PERMISSIONS } from "@/lib/navigation";
import { cn, formatFileSize, formatIST, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  BatchVerificationReportResponse,
  BulkCaseFolderSummary,
  CaseImportRowStatus,
  ImportMessageResponse,
  ImportRowResponse,
  RowPdfMatchStatus,
} from "@/types/caseImports";
import { isJobActive } from "@/types/jobs";

type WorkbenchTab = "rows" | "zip" | "messages";
const ROWS_PAGE_SIZE = 25;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROW_STATUS_TABS: Array<{ value: "" | CaseImportRowStatus; label: string }> = [
  { value: "", label: "All rows" },
  { value: "INVALID", label: "Invalid" },
  { value: "VALID", label: "Valid" },
  { value: "IMPORTED", label: "Imported" },
  { value: "SKIPPED", label: "Skipped" },
  { value: "PENDING", label: "Pending" },
];

const PDF_MATCH_FILTERS: Array<{ value: "" | RowPdfMatchStatus; label: string }> = [
  { value: "", label: "All PDF states" },
  { value: "MATCHED", label: "Matched" },
  { value: "MISSING_PDF", label: "Missing PDF" },
  { value: "MULTIPLE_PDFS", label: "Multiple PDFs" },
  { value: "CONTENT_MISMATCH", label: "Check text" },
  { value: "PENDING", label: "Pending" },
];

export function BatchDetailClient({ batchId }: { batchId: string }) {
  const zipInputRef = useRef<HTMLInputElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const invalidateImports = useInvalidateImports();

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const hasRole = useAuthStore((s) => s.hasRole);

  const canRead = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:read:assigned",
    "imports:batch:confirm",
    "client:org:read"
  );
  const canReview = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:confirm",
    "imports:batch:review:assigned"
  );
  const canRequestChanges = hasAnyPermission(
    "imports:batch:confirm",
    "imports:batch:review:assigned"
  );
  const canAssignManager = hasPermission("cases:assign:manager");
  const canReadManagers = hasPermission("staff:cm:read");
  const canBrowseArbs = hasPermission("users:arbitrators:manage");
  const canEditRow = hasPermission("imports:row:edit");
  const canConfirm = hasPermission("imports:batch:confirm");
  const canArchive = hasPermission("imports:batch:archive");
  const canZipUpload = hasPermission("imports:zip:upload");
  const canPollJobs = hasAnyPermission(...JOB_VIEW_PERMISSIONS);
  const isStaff = hasRole("SUPER_ADMIN", "ADMIN", "CASE_MANAGER");

  const [tab, setTab] = useState<WorkbenchTab>("rows");
  const [moreOpen, setMoreOpen] = useState(false);
  const [rowStatusFilter, setRowStatusFilter] = useState<"" | CaseImportRowStatus>("");
  const [pdfMatchFilter, setPdfMatchFilter] = useState<"" | RowPdfMatchStatus>("");
  const [rowPage, setRowPage] = useState(0);

  const [revalidating, setRevalidating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState<"csv" | "json" | null>(
    null
  );
  const [verificationReport, setVerificationReport] =
    useState<BatchVerificationReportResponse | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);

  // Assign Case Manager modal
  const [assignCmOpen, setAssignCmOpen] = useState(false);
  const [cmManualMode, setCmManualMode] = useState(false);
  const [cmSearch, setCmSearch] = useState("");
  const [debouncedCmSearch, setDebouncedCmSearch] = useState("");
  const [selectedCmId, setSelectedCmId] = useState("");
  const [assignCmReason, setAssignCmReason] = useState("");
  const [assignCmError, setAssignCmError] = useState<string | null>(null);
  const [assignCmStatus, setAssignCmStatus] = useState<ButtonStatus>("idle");

  // Confirm & Folder modal
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [folders, setFolders] = useState<BulkCaseFolderSummary[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [caseManagerId, setCaseManagerId] = useState("");
  const [arbitratorId, setArbitratorId] = useState("");
  const [allowPartial, setAllowPartial] = useState(false);
  const [allowMissingPdfs, setAllowMissingPdfs] = useState(false);
  const [registerImmediately, setRegisterImmediately] = useState(true);
  const [seat, setSeat] = useState("New Delhi");
  const [language, setLanguage] = useState("English");
  const [confirmReason, setConfirmReason] = useState("");
  const [confirmStatus, setConfirmStatus] = useState<ButtonStatus>("idle");
  const [confirmTaskId, setConfirmTaskId] = useState<string | null>(null);

  const [reasonModal, setReasonModal] = useState<
    null | "archive" | "restore" | "request-changes" | "reject"
  >(null);

  // Inline row editor drawer
  const [editingRow, setEditingRow] = useState<ImportRowResponse | null>(null);
  const [editJsonText, setEditJsonText] = useState("");
  const [editMarkSkipped, setEditMarkSkipped] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<ButtonStatus>("idle");

  // ZIP upload & preview
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [zipPct, setZipPct] = useState(0);
  const [zipUploading, setZipUploading] = useState(false);
  const [zipTaskId, setZipTaskId] = useState<string | null>(null);
  const [previewingArtifactId, setPreviewingArtifactId] = useState<string | null>(
    null
  );

  // Messages
  const [messages, setMessages] = useState<ImportMessageResponse[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [msgBody, setMsgBody] = useState("");
  const [msgInternal, setMsgInternal] = useState(false);
  const [msgSending, setMsgSending] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    function onMouseDown(e: MouseEvent) {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  const batchQuery = useImportBatch(batchId, canRead);
  const batch = batchQuery.data;

  const rowsQuery = useImportRows(
    batchId,
    {
      validation_status: rowStatusFilter || undefined,
      pdf_match_status: pdfMatchFilter || undefined,
      limit: ROWS_PAGE_SIZE,
      offset: rowPage * ROWS_PAGE_SIZE,
    },
    canRead && tab === "rows" && Boolean(batch)
  );

  const zipReportQuery = useZipReport(
    batchId,
    canRead && tab === "zip" && Boolean(batch)
  );

  const cmListQuery = useCaseManagersList(
    {
      status: "ACTIVE",
      search: assignCmOpen ? debouncedCmSearch || undefined : undefined,
      limit: 50,
      offset: 0,
    },
    (assignCmOpen || confirmOpen) && canReadManagers
  );

  const arbListQuery = useArbitratorsList(
    {
      empanelment_status: "ACTIVE",
      is_active: true,
      limit: 50,
      offset: 0,
    },
    confirmOpen && canBrowseArbs
  );

  const confirmJob = useJobStatus({
    taskId: confirmTaskId,
    enabled: Boolean(confirmTaskId && canPollJobs),
  });

  const zipJob = useJobStatus({
    taskId: zipTaskId,
    enabled: Boolean(zipTaskId && canPollJobs),
  });

  useEffect(() => {
    if (!assignCmOpen || cmManualMode || !canReadManagers) return;
    const t = setTimeout(() => setDebouncedCmSearch(cmSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [cmSearch, assignCmOpen, cmManualMode, canReadManagers]);

  const loadMessages = useCallback(async () => {
    setMessagesLoading(true);
    try {
      const res = await caseImportsApi.listMessages(batchId);
      setMessages(res.items ?? []);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setMessagesLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    if (!canRead || tab !== "messages" || !batch) return;
    void loadMessages();
  }, [canRead, tab, batch, loadMessages]);

  useEffect(() => {
    if (confirmJob.data && !isJobActive(confirmJob.data.status)) {
      invalidateImports(batchId);
    }
  }, [confirmJob.data, batchId, invalidateImports]);

  useEffect(() => {
    if (zipJob.data && !isJobActive(zipJob.data.status)) {
      invalidateImports(batchId);
    }
  }, [zipJob.data, batchId, invalidateImports]);

  if (!canRead) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to inspect import batches.
        </p>
        <Link href="/imports" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to imports
          </Button>
        </Link>
      </div>
    );
  }

  if (batchQuery.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-36 w-full rounded-2xl border border-border" />
        <Skeleton className="h-80 w-full rounded-2xl border border-border" />
      </div>
    );
  }

  if (batchQuery.error || !batch) {
    const apiErr = batchQuery.error ? parseApiError(batchQuery.error) : null;
    return (
      <div className="space-y-4">
        <Link
          href="/imports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to imports</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Batch unavailable"
          message={apiErr?.message ?? "This import batch could not be found."}
          requestId={apiErr && apiErr.status >= 500 ? apiErr.requestId : null}
        />
      </div>
    );
  }

  const currentBatch = batch;
  const isArchived = currentBatch.status === "ARCHIVED";
  const isRejected = currentBatch.status === "REJECTED";
  const inFlight = isBatchInFlight(currentBatch.status);
  const statusMeta = BATCH_STATUS_META[currentBatch.status] ?? {
    label: currentBatch.status,
    variant: "neutral" as const,
  };

  const rows = rowsQuery.data?.items ?? [];
  const totalRows = rowsQuery.data?.total ?? 0;
  const totalRowPages = Math.max(1, Math.ceil(totalRows / ROWS_PAGE_SIZE));
  const managers = cmListQuery.data?.items ?? [];
  const arbitrators = arbListQuery.data?.items ?? [];

  function openAssignCmModal() {
    setCmManualMode(!canReadManagers);
    setCmSearch("");
    setDebouncedCmSearch("");
    setSelectedCmId(currentBatch.assigned_case_manager_id ?? "");
    setAssignCmReason("");
    setAssignCmError(null);
    setAssignCmStatus("idle");
    setAssignCmOpen(true);
  }

  async function handleAssignManager() {
    if (!UUID_RE.test(selectedCmId.trim())) {
      setAssignCmError(
        cmManualMode
          ? "Enter a valid Case Manager account ID."
          : "Select an active Case Manager from the list."
      );
      return;
    }
    if (assignCmReason.trim().length < 3) {
      setAssignCmError("Provide a brief reason (at least 3 characters).");
      return;
    }
    setAssignCmError(null);
    setAssignCmStatus("loading");
    try {
      const updated = await caseImportsApi.assignManager(batchId, {
        case_manager_id: selectedCmId.trim(),
        reason: assignCmReason.trim(),
      });
      invalidateImports(batchId);
      setAssignCmStatus("success");
      toast.success(
        `Assigned to ${updated.assigned_case_manager_name ?? "Case Manager"}.`
      );
      setTimeout(() => setAssignCmOpen(false), 240);
    } catch (err) {
      setAssignCmStatus("idle");
      setAssignCmError(parseApiError(err).message);
    }
  }

  async function handleDownloadReport(format: "csv" | "json") {
    setDownloadingReport(format);
    try {
      const blob = await caseImportsApi.downloadValidationReport(batchId, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${currentBatch.batch_code}_validation_report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${format.toUpperCase()} validation report.`);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setDownloadingReport(null);
    }
  }

  async function openConfirmModal() {
    setAllowPartial(currentBatch.invalid_rows > 0);
    setAllowMissingPdfs((currentBatch.missing_pdf_count ?? 0) > 0);
    setSelectedFolderId(currentBatch.folder_id ?? "");
    setNewFolderName("");
    setCaseManagerId(currentBatch.assigned_case_manager_id ?? "");
    setArbitratorId("");
    setConfirmReason("");
    setConfirmStatus("idle");
    setConfirmOpen(true);

    if (currentBatch.client_org_id) {
      try {
        const res = await caseImportsApi.listFolders({
          client_org_id: currentBatch.client_org_id,
          limit: 50,
        });
        setFolders(res.items ?? []);
      } catch {
        setFolders([]);
      }
    }
  }

  async function handleRevalidate() {
    setActionError(null);
    setRevalidating(true);
    try {
      const res = await caseImportsApi.revalidate(batchId);
      invalidateImports(batchId);
      toast.success(
        `Revalidated: ${res.valid_rows} valid, ${res.invalid_rows} invalid.`
      );
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setRevalidating(false);
    }
  }

  async function handleVerifyExcelVsZip() {
    setActionError(null);
    setVerifying(true);
    try {
      const rep = await caseImportsApi.verifyBatch(batchId);
      setVerificationReport(rep);
      if (rep.celery_task_id) setZipTaskId(rep.celery_task_id);
      invalidateImports(batchId);
      toast.success(rep.message);
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setVerifying(false);
    }
  }

  function openRowEditor(row: ImportRowResponse) {
    setEditingRow(row);
    setEditJsonText(JSON.stringify(row.raw_data ?? {}, null, 2));
    setEditMarkSkipped(row.validation_status === "SKIPPED");
    setEditError(null);
    setEditStatus("idle");
  }

  async function saveRowEdit() {
    if (!editingRow) return;
    let parsed: Record<string, unknown>;
    try {
      const raw = JSON.parse(editJsonText);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        setEditError("Row data must be a JSON object.");
        return;
      }
      parsed = raw as Record<string, unknown>;
    } catch {
      setEditError("Invalid JSON syntax.");
      return;
    }
    setEditError(null);
    setEditStatus("loading");
    try {
      await caseImportsApi.patchRow(batchId, editingRow.row_number, {
        updates: parsed,
        mark_skipped: editMarkSkipped,
      });
      invalidateImports(batchId);
      setEditStatus("success");
      toast.success(`Row #${editingRow.row_number} updated.`);
      setTimeout(() => setEditingRow(null), 240);
    } catch (err) {
      setEditStatus("idle");
      setEditError(parseApiError(err).message);
    }
  }

  async function handleConfirmBatch() {
    setConfirmStatus("loading");
    setActionError(null);
    try {
      const res = await caseImportsApi.confirmBatch(batchId, {
        folder_id: selectedFolderId || null,
        folder_name:
          !selectedFolderId && newFolderName.trim()
            ? newFolderName.trim()
            : null,
        case_manager_id: caseManagerId.trim() || null,
        arbitrator_id: arbitratorId.trim() || null,
        register_immediately: registerImmediately,
        allow_partial: allowPartial,
        allow_missing_pdfs: allowMissingPdfs,
        default_seat_of_arbitration: seat.trim() || "New Delhi",
        default_language: language.trim() || "English",
        reason: confirmReason.trim() || null,
      });
      if (res.celery_task_id) setConfirmTaskId(res.celery_task_id);
      invalidateImports(batchId);
      setConfirmStatus("success");
      toast.success(res.message);
      setTimeout(() => setConfirmOpen(false), 260);
    } catch (err) {
      setConfirmStatus("idle");
      setActionError(parseApiError(err));
      setConfirmOpen(false);
    }
  }

  async function handleReasonAction(reason: string) {
    if (!reasonModal) return;
    if (reasonModal === "archive") {
      await caseImportsApi.archiveBatch(batchId, reason);
      toast.success("Batch archived.");
    } else if (reasonModal === "restore") {
      await caseImportsApi.restoreBatch(batchId, reason);
      toast.success("Batch restored.");
    } else if (reasonModal === "request-changes") {
      await caseImportsApi.requestChanges(batchId, reason);
      toast.success("Changes requested and organization notified.");
    } else if (reasonModal === "reject") {
      await caseImportsApi.rejectBatch(batchId, reason);
      toast.success("Batch rejected.");
    }
    invalidateImports(batchId);
    if (tab === "messages") void loadMessages();
  }

  function handleZipSelect(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith(".zip")) {
      toast.error("Only .zip archives are accepted.");
      return;
    }
    if (picked.size > MAX_ZIP_UPLOAD_BYTES) {
      toast.error(`ZIP exceeds ${MAX_ZIP_UPLOAD_MB} MB limit.`);
      return;
    }
    setZipFile(picked);
  }

  async function handleZipUpload() {
    if (!zipFile) return;
    setZipUploading(true);
    setZipPct(0);
    setActionError(null);
    try {
      const res = await caseImportsApi.uploadDocumentsZip({
        batchId,
        file: zipFile,
        onUploadProgress: setZipPct,
      });
      setZipTaskId(res.celery_task_id);
      setZipFile(null);
      invalidateImports(batchId);
      toast.success(res.message);
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setZipUploading(false);
      setZipPct(0);
    }
  }

  async function handlePreviewArtifact(artifactId: string) {
    setPreviewingArtifactId(artifactId);
    try {
      const res = await caseImportsApi.getArtifactPreviewUrl(batchId, artifactId);
      window.open(res.preview_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setPreviewingArtifactId(null);
    }
  }

  async function handleSendMessage() {
    if (!msgBody.trim()) return;
    setMsgSending(true);
    try {
      const created = await caseImportsApi.createMessage(batchId, {
        body: msgBody.trim(),
        is_internal: isStaff ? msgInternal : false,
      });
      setMessages((prev) => [...prev, created]);
      setMsgBody("");
      toast.success("Message posted.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setMsgSending(false);
    }
  }

  const reasonModalMeta = {
    archive: {
      title: "Archive import batch",
      subtitle: "Recorded in the audit trail.",
      confirmLabel: "Archive",
      variant: "danger" as const,
    },
    restore: {
      title: "Restore batch",
      subtitle: "Restores archived batch to its prior state.",
      confirmLabel: "Restore",
      variant: "primary" as const,
    },
    "request-changes": {
      title: "Request changes",
      subtitle: "Sets CHANGES_REQUESTED and notifies the organization.",
      confirmLabel: "Send request",
      variant: "primary" as const,
    },
    reject: {
      title: "Reject bulk import batch",
      subtitle: "Marks batch REJECTED and cleans up staged ZIP files.",
      confirmLabel: "Reject batch",
      variant: "danger" as const,
    },
  }[reasonModal ?? "archive"];

  const overflowActions: Array<{
    label: string;
    icon: typeof RefreshCw;
    danger?: boolean;
    disabled?: boolean;
    onClick: () => void;
  }> = [];

  if (canReview && !isArchived && !isRejected) {
    overflowActions.push({
      label: revalidating ? "Revalidating…" : "Revalidate rows",
      icon: RefreshCw,
      disabled: revalidating,
      onClick: () => void handleRevalidate(),
    });
  }
  if (canRead && currentBatch.total_rows > 0) {
    overflowActions.push({
      label:
        downloadingReport === "csv" ? "Downloading CSV…" : "Download CSV report",
      icon: Download,
      disabled: downloadingReport !== null,
      onClick: () => void handleDownloadReport("csv"),
    });
    overflowActions.push({
      label:
        downloadingReport === "json"
          ? "Downloading JSON…"
          : "Download JSON report",
      icon: Download,
      disabled: downloadingReport !== null,
      onClick: () => void handleDownloadReport("json"),
    });
  }
  if (canRequestChanges && !isArchived && !isRejected && !inFlight) {
    overflowActions.push({
      label: "Request changes from org",
      icon: MessageSquare,
      onClick: () => setReasonModal("request-changes"),
    });
  }
  if (canConfirm && !isArchived && !isRejected && !inFlight) {
    overflowActions.push({
      label: "Reject batch",
      icon: XCircle,
      danger: true,
      onClick: () => setReasonModal("reject"),
    });
  }
  if (canArchive && !isArchived) {
    overflowActions.push({
      label: "Archive batch",
      icon: Archive,
      onClick: () => setReasonModal("archive"),
    });
  }
  if (canArchive && isArchived) {
    overflowActions.push({
      label: "Restore batch",
      icon: RotateCcw,
      onClick: () => setReasonModal("restore"),
    });
  }

  function jumpToRowFilter(
    nextStatus: "" | CaseImportRowStatus,
    nextPdf: "" | RowPdfMatchStatus = ""
  ) {
    setTab("rows");
    setRowStatusFilter(nextStatus);
    setPdfMatchFilter(nextPdf);
    setRowPage(0);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          href="/imports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to batches</span>
        </Link>

        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-ink">
                    {currentBatch.batch_code}
                  </span>
                  <Badge variant={statusMeta.variant} size="sm" dot>
                    {statusMeta.label}
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    {currentBatch.file_format}
                  </Badge>
                  {currentBatch.source_type === "ORG_REQUEST" && (
                    <Badge variant="gold" size="sm">
                      Org Request
                    </Badge>
                  )}
                  {currentBatch.zip_status && (
                    <Badge variant="neutral" size="sm">
                      ZIP: {currentBatch.zip_status}
                    </Badge>
                  )}
                </div>
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">
                  {currentBatch.file_name}
                </h1>
                <p className="text-xs text-ink-muted">
                  {[
                    currentBatch.client_org_name
                      ? `${currentBatch.client_org_name} (${currentBatch.client_org_code ?? ""})`
                      : null,
                    currentBatch.assigned_case_manager_name
                      ? `CM: ${currentBatch.assigned_case_manager_name}`
                      : "CM: Unassigned",
                    `Uploaded ${formatIST(currentBatch.created_at)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {currentBatch.folder_id && (
                  <div className="pt-1">
                    <Link
                      href={`/imports/folders/${currentBatch.folder_id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-gold-hover hover:underline"
                    >
                      <span>
                        Folder: {currentBatch.folder_code ?? "View folder"}
                        {currentBatch.folder_name
                          ? ` — ${currentBatch.folder_name}`
                          : ""}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>

              {/* Clean 1 + 2 + Overflow Action Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {canAssignManager && !isArchived && !isRejected && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={openAssignCmModal}
                  >
                    <UserPlus
                      strokeWidth={1.6}
                      className="h-3.5 w-3.5 text-gold-hover"
                    />
                    <span>
                      {currentBatch.assigned_case_manager_id
                        ? "Reassign CM"
                        : "Assign CM"}
                    </span>
                  </Button>
                )}

                {canReview && !isArchived && !isRejected && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={verifying}
                    loadingText="Verifying…"
                    onClick={() => void handleVerifyExcelVsZip()}
                  >
                    <ScanSearch strokeWidth={1.6} className="h-3.5 w-3.5" />
                    <span>Verify Excel vs. ZIP</span>
                  </Button>
                )}

                {canConfirm &&
                  !isArchived &&
                  !isRejected &&
                  !inFlight &&
                  currentBatch.valid_rows > 0 && (
                    <Button size="sm" onClick={() => void openConfirmModal()}>
                      <CheckCircle2 strokeWidth={1.7} className="h-3.5 w-3.5" />
                      <span>Confirm &amp; create cases</span>
                    </Button>
                  )}

                {overflowActions.length > 0 && (
                  <div ref={moreMenuRef} className="relative">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-haspopup="menu"
                      aria-expanded={moreOpen}
                      onClick={() => setMoreOpen((v) => !v)}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                      <span>More</span>
                    </Button>
                    <AnimatePresence>
                      {moreOpen && (
                        <motion.div
                          role="menu"
                          initial={{ opacity: 0, y: 6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.98 }}
                          transition={{ duration: 0.14, ease: EASE_SLEEK }}
                          className="absolute right-0 z-40 mt-1.5 w-56 overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-xl ring-1 ring-ink/[0.05]"
                        >
                          {overflowActions.map((act) => {
                            const Icon = act.icon;
                            return (
                              <button
                                key={act.label}
                                type="button"
                                role="menuitem"
                                disabled={act.disabled}
                                onClick={() => {
                                  setMoreOpen(false);
                                  act.onClick();
                                }}
                                className={cn(
                                  "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer",
                                  act.danger
                                    ? "text-red-700 hover:bg-red-50"
                                    : "text-ink hover:bg-canvas"
                                )}
                              >
                                <Icon strokeWidth={1.6} className="h-3.5 w-3.5" />
                                <span>{act.label}</span>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>

            {/* Interactive KPI Strip (click to filter rows!) */}
            <dl className="mt-6 grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-canvas/55 sm:grid-cols-6 sm:divide-x sm:divide-y-0">
              <button
                type="button"
                onClick={() => jumpToRowFilter("", "")}
                className="p-4 text-left transition-colors hover:bg-surface cursor-pointer"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Total rows
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">
                  {currentBatch.total_rows}
                </dd>
              </button>
              <button
                type="button"
                onClick={() => jumpToRowFilter("VALID", "")}
                className="p-4 text-left transition-colors hover:bg-surface cursor-pointer"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Valid
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-emerald-700">
                  {currentBatch.valid_rows}
                </dd>
              </button>
              <button
                type="button"
                onClick={() => jumpToRowFilter("INVALID", "")}
                className="p-4 text-left transition-colors hover:bg-surface cursor-pointer"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Invalid
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-red-700">
                  {currentBatch.invalid_rows}
                </dd>
              </button>
              <button
                type="button"
                onClick={() => jumpToRowFilter("", "MISSING_PDF")}
                className="p-4 text-left transition-colors hover:bg-surface cursor-pointer"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Missing PDFs
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-amber-700">
                  {currentBatch.missing_pdf_count ?? 0}
                </dd>
              </button>
              <button
                type="button"
                onClick={() => setTab("zip")}
                className="p-4 text-left transition-colors hover:bg-surface cursor-pointer"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Orphan PDFs
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-ink-muted">
                  {currentBatch.orphan_pdf_count ?? 0}
                </dd>
              </button>
              <button
                type="button"
                onClick={() => jumpToRowFilter("IMPORTED", "")}
                className="p-4 text-left transition-colors hover:bg-surface cursor-pointer"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Cases created
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">
                  {currentBatch.created_cases_count}
                </dd>
              </button>
            </dl>
          </div>
        </section>
      </div>

      {currentBatch.error_summary && (
        <AlertBanner
          variant="error"
          title="Batch error summary"
          message={currentBatch.error_summary}
        />
      )}
      {currentBatch.rejection_reason && (
        <AlertBanner
          variant="error"
          title="Rejection reason"
          message={currentBatch.rejection_reason}
        />
      )}
      {verificationReport && (
        <AlertBanner
          variant={
            verificationReport.invalid_rows > 0 ||
            verificationReport.missing_pdf_count > 0
              ? "warning"
              : "success"
          }
          title={`Verification: ${verificationReport.matched_pdf_rows}/${verificationReport.total_rows} rows matched PDFs`}
          message={`${verificationReport.message} Missing PDFs: ${verificationReport.missing_pdf_count}, Orphan PDFs: ${verificationReport.orphan_pdf_count}, Content warnings: ${verificationReport.content_mismatch_rows}.`}
          onDismiss={() => setVerificationReport(null)}
        />
      )}
      {actionError && (
        <AlertBanner
          variant="error"
          title="Action failed"
          message={actionError.message}
          requestId={actionError.status >= 500 ? actionError.requestId : null}
          onDismiss={() => setActionError(null)}
        />
      )}
      {confirmJob.data && (
        <AlertBanner
          variant={
            confirmJob.data.status === "FAILED"
              ? "error"
              : confirmJob.data.status === "PARTIAL"
                ? "warning"
                : confirmJob.data.status === "COMPLETED"
                  ? "success"
                  : "info"
          }
          title={`Case creation job: ${confirmJob.data.status}`}
          message={
            confirmJob.data.last_error ??
            `Progress ${confirmJob.data.progress_pct}% (${confirmJob.data.processed_count}/${confirmJob.data.total_count || "…"}).`
          }
        />
      )}

      {/* Workbench Tabs */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div
          role="tablist"
          className="flex items-center gap-1 border-b border-border px-4 sm:px-6"
        >
          {(
            [
              { id: "rows", label: `Staged rows (${currentBatch.total_rows})` },
              { id: "zip", label: "Documents ZIP" },
              { id: "messages", label: "Messages" },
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
                  "relative inline-flex items-center gap-1.5 px-3.5 py-3.5 text-xs font-semibold transition-colors cursor-pointer",
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                {t.id === "messages" && (
                  <MessageSquare className="h-3.5 w-3.5" />
                )}
                <span>{t.label}</span>
                {active && (
                  <motion.span
                    layoutId="import-workbench-tab"
                    transition={{ duration: 0.22, ease: EASE_SLEEK }}
                    className="absolute inset-x-1 bottom-0 h-[2.5px] rounded-full bg-gold"
                  />
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {tab === "rows" ? (
            <motion.div
              key="tab-rows"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_SLEEK }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {ROW_STATUS_TABS.map((opt) => {
                    const active = rowStatusFilter === opt.value;
                    return (
                      <button
                        key={opt.value || "all"}
                        type="button"
                        onClick={() => {
                          setRowStatusFilter(opt.value);
                          setRowPage(0);
                        }}
                        className={cn(
                          "shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                          active
                            ? "border-gold/45 bg-gold-soft font-semibold text-ink"
                            : "border-border bg-surface text-ink-muted hover:text-ink"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <select
                  aria-label="Filter by PDF match status"
                  value={pdfMatchFilter}
                  onChange={(e) => {
                    setPdfMatchFilter(e.target.value as "" | RowPdfMatchStatus);
                    setRowPage(0);
                  }}
                  className="h-8 rounded-full border border-border bg-surface px-3 text-[11px] font-medium text-ink outline-none focus:border-gold"
                >
                  {PDF_MATCH_FILTERS.map((opt) => (
                    <option key={opt.value || "all"} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {rowsQuery.isLoading ? (
                <div className="space-y-2.5 p-5">
                  <Skeleton className="h-12 w-full rounded-xl" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              ) : rows.length === 0 ? (
                <div className="px-6 py-12 text-center text-xs text-ink-muted">
                  No rows match this filter.
                </div>
              ) : (
                <>
                  <div data-lenis-prevent className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          <th className="px-5 py-3">Row</th>
                          <th className="px-4 py-3">Loan ID &amp; Borrower</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">PDF Match</th>
                          <th className="px-4 py-3">Errors &amp; Warnings</th>
                          <th className="px-4 py-3">Case</th>
                          <th className="px-5 py-3 text-right">Edit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/80">
                        {rows.map((r) => {
                          const rMeta = ROW_STATUS_META[r.validation_status] ?? {
                            label: r.validation_status,
                            variant: "neutral" as const,
                          };
                          const pdfKey = r.pdf_match_status ?? "PENDING";
                          const pMeta = PDF_MATCH_STATUS_META[pdfKey] ?? {
                            label: pdfKey,
                            variant: "neutral" as const,
                          };
                          const loanId = String(
                            r.normalized_data?.loan_id ??
                              r.raw_data?.loan_id ??
                              "—"
                          );
                          const borrower = String(
                            r.normalized_data?.respondent_name ??
                              r.raw_data?.respondent_name ??
                              r.raw_data?.title ??
                              "—"
                          );
                          const editable =
                            canEditRow &&
                            !isArchived &&
                            r.validation_status !== "IMPORTED";
                          const warnings = r.verification_warnings ?? [];

                          return (
                            <tr
                              key={r.id}
                              className="transition-colors hover:bg-canvas/65"
                            >
                              <td className="px-5 py-3.5 font-mono text-[11px] tabular-nums text-ink-muted">
                                #{r.row_number}
                              </td>
                              <td className="max-w-[260px] px-4 py-3.5">
                                <p className="font-mono text-[11px] font-semibold text-ink">
                                  {loanId}
                                </p>
                                <p className="mt-0.5 truncate text-ink-muted">
                                  {borrower}
                                </p>
                              </td>
                              <td className="px-4 py-3.5">
                                <Badge variant={rMeta.variant} size="sm" dot>
                                  {rMeta.label}
                                </Badge>
                              </td>
                              <td className="px-4 py-3.5">
                                <Badge variant={pMeta.variant} size="sm">
                                  {pMeta.label}
                                  {(r.matched_artifact_count ?? 0) > 0
                                    ? ` (${r.matched_artifact_count})`
                                    : ""}
                                </Badge>
                              </td>
                              <td className="max-w-[260px] px-4 py-3.5">
                                {r.errors.length === 0 &&
                                warnings.length === 0 ? (
                                  <span className="text-ink-muted/60">—</span>
                                ) : (
                                  <ul className="space-y-0.5 text-[11px]">
                                    {r.errors.map((err, i) => (
                                      <li
                                        key={`e-${i}`}
                                        className="truncate text-red-700"
                                      >
                                        <span className="font-mono">
                                          {err.field}:
                                        </span>{" "}
                                        {err.message}
                                      </li>
                                    ))}
                                    {warnings.map((w, i) => (
                                      <li
                                        key={`w-${i}`}
                                        className="truncate text-amber-700"
                                      >
                                        <span className="font-mono">
                                          {w.field}:
                                        </span>{" "}
                                        {w.message}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                {r.created_case_id ? (
                                  <Link
                                    href={`/cases/${r.created_case_id}`}
                                    className="inline-flex items-center gap-1 font-semibold text-gold-hover hover:underline"
                                  >
                                    <span>View case</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                ) : (
                                  <span className="text-ink-muted/60">—</span>
                                )}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                {editable ? (
                                  <button
                                    type="button"
                                    onClick={() => openRowEditor(r)}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink hover:border-gold/50 cursor-pointer"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    <span>Edit</span>
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-ink-muted/60">
                                    Locked
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {totalRowPages > 1 && (
                    <div className="flex items-center justify-between border-t border-border bg-canvas/55 px-5 py-3 text-xs text-ink-muted">
                      <span className="tabular-nums">
                        Page {rowPage + 1} of {totalRowPages}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={rowPage === 0}
                          onClick={() => setRowPage((p) => Math.max(0, p - 1))}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-ink disabled:opacity-45 cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          <span>Prev</span>
                        </button>
                        <button
                          type="button"
                          disabled={rowPage + 1 >= totalRowPages}
                          onClick={() => setRowPage((p) => p + 1)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-ink disabled:opacity-45 cursor-pointer"
                        >
                          <span>Next</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          ) : tab === "zip" ? (
            <motion.div
              key="tab-zip"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_SLEEK }}
              className="space-y-5 p-5 sm:p-6"
            >
              {canZipUpload && !isArchived && !isRejected && (
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-dashed border-border bg-canvas/60 p-5 sm:flex-row sm:items-center">
                  <div>
                    <input
                      ref={zipInputRef}
                      type="file"
                      accept=".zip,application/zip"
                      className="sr-only"
                      onChange={handleZipSelect}
                    />
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <FolderArchive
                        strokeWidth={1.6}
                        className="h-4 w-4 text-gold-hover"
                      />
                      <span>
                        {zipFile
                          ? `${zipFile.name} (${formatFileSize(zipFile.size)})`
                          : "Upload documents ZIP for Loan ID matching"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      Name PDFs as{" "}
                      <span className="font-mono text-ink">loanid.pdf</span>{" "}
                      (e.g., LN100234.pdf). Multi-doc batches also support{" "}
                      <span className="font-mono">CASEID/DocType.pdf</span>. Max{" "}
                      {MAX_ZIP_UPLOAD_MB} MB.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={zipUploading}
                      onClick={() => zipInputRef.current?.click()}
                    >
                      Choose .zip
                    </Button>
                    {zipFile && (
                      <Button
                        size="sm"
                        loading={zipUploading}
                        loadingText={`${zipPct || 0}%`}
                        onClick={() => void handleZipUpload()}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload ZIP</span>
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {zipJob.data && (
                <AlertBanner
                  variant={
                    zipJob.data.status === "FAILED"
                      ? "error"
                      : zipJob.data.status === "PARTIAL"
                        ? "warning"
                        : zipJob.data.status === "COMPLETED"
                          ? "success"
                          : "info"
                  }
                  title={`ZIP job: ${zipJob.data.status}`}
                  message={
                    zipJob.data.last_error ??
                    `Progress ${zipJob.data.progress_pct}%`
                  }
                />
              )}

              {zipReportQuery.data && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(zipReportQuery.data.counts).map(
                      ([st, cnt]) => {
                        const zMeta = ZIP_ARTIFACT_STATUS_META[
                          st as keyof typeof ZIP_ARTIFACT_STATUS_META
                        ] ?? { label: st, variant: "neutral" as const };
                        return (
                          <Badge key={st} variant={zMeta.variant} size="sm" dot>
                            {zMeta.label}: {cnt}
                          </Badge>
                        );
                      }
                    )}
                  </div>

                  <div className="divide-y divide-border/80 overflow-hidden rounded-xl border border-border">
                    {zipReportQuery.data.items.map((art) => {
                      const zMeta = ZIP_ARTIFACT_STATUS_META[art.status] ?? {
                        label: art.status,
                        variant: "neutral" as const,
                      };
                      const size = art.file_size_bytes ?? art.bytes_size ?? 0;
                      return (
                        <div
                          key={art.id}
                          className="flex flex-col gap-1.5 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate font-semibold text-ink">
                                {art.original_filename ?? art.entry_name}
                              </p>
                              {art.doc_type_label && (
                                <Badge variant="neutral" size="sm">
                                  {art.doc_type_label}
                                </Badge>
                              )}
                              {art.pdf_text_verified && (
                                <Badge variant="success" size="sm">
                                  <FileCheck2 className="mr-1 h-2.5 w-2.5" />
                                  Text verified
                                </Badge>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                              {art.matched_loan_id
                                ? `Loan: ${art.matched_loan_id}`
                                : "Unmatched"}
                              {art.relative_folder
                                ? ` · Folder: ${art.relative_folder}`
                                : ""}{" "}
                              · {formatFileSize(size)} ·{" "}
                              {formatISTDate(art.created_at)}
                            </p>
                            {art.error_message && (
                              <p className="text-[11px] text-red-700">
                                {art.error_message}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {art.cloudinary_public_id && (
                              <button
                                type="button"
                                disabled={previewingArtifactId === art.id}
                                onClick={() => void handlePreviewArtifact(art.id)}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface px-2 text-[11px] font-medium text-ink hover:border-gold/50 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                <span>
                                  {previewingArtifactId === art.id
                                    ? "Opening…"
                                    : "Preview"}
                                </span>
                              </button>
                            )}
                            {art.matched_case_id && (
                              <Link
                                href={`/cases/${art.matched_case_id}`}
                                className="text-[11px] font-semibold text-gold-hover hover:underline"
                              >
                                Case
                              </Link>
                            )}
                            <Badge variant={zMeta.variant} size="sm" dot>
                              {zMeta.label}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="tab-messages"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_SLEEK }}
              className="space-y-4 p-5 sm:p-6"
            >
              {messagesLoading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-16 w-full rounded-xl" />
                  <Skeleton className="h-16 w-full rounded-xl" />
                </div>
              ) : messages.length === 0 ? (
                <div className="rounded-xl border border-border bg-canvas/50 px-5 py-10 text-center text-xs text-ink-muted">
                  No messages yet. Post a note below to coordinate on this batch.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        "rounded-xl border p-3.5 text-xs",
                        m.is_internal
                          ? "border-amber-300/80 bg-amber-50/60"
                          : "border-border bg-canvas/45"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink">
                            {m.sender_name ?? "User"}
                          </span>
                          {m.sender_staff_code && (
                            <span className="font-mono text-[10px] text-ink-muted">
                              {m.sender_staff_code}
                            </span>
                          )}
                          {m.is_internal && (
                            <Badge variant="warning" size="sm">
                              <Lock className="mr-1 h-2.5 w-2.5" />
                              Internal Staff Note
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] tabular-nums text-ink-muted">
                          {m.created_at_ist || formatIST(m.created_at)}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink">
                        {m.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 rounded-xl border border-border bg-canvas/50 p-4">
                <textarea
                  rows={3}
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder="Write a message about missing rows, PDFs, or folder allocation…"
                  className="w-full rounded-xl border border-border bg-surface p-3 text-xs text-ink outline-none focus:border-gold"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {isStaff ? (
                    <Checkbox
                      checked={msgInternal}
                      onChange={(e) => setMsgInternal(e.target.checked)}
                      label="Internal staff note (hidden from organisation)"
                    />
                  ) : (
                    <span className="text-[11px] text-ink-muted">
                      Visible to IIDRC staff &amp; assigned Case Manager.
                    </span>
                  )}
                  <Button
                    size="sm"
                    loading={msgSending}
                    disabled={!msgBody.trim()}
                    onClick={() => void handleSendMessage()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Post message</span>
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Assign Case Manager Modal */}
      <Modal
        open={assignCmOpen}
        onClose={
          assignCmStatus === "loading" ? () => {} : () => setAssignCmOpen(false)
        }
        title={
          currentBatch.assigned_case_manager_id
            ? "Reassign Case Manager"
            : "Assign Case Manager"
        }
        subtitle="The assigned Case Manager can inspect rows, verify Excel vs. ZIP, and request changes."
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={assignCmStatus === "loading"}
              onClick={() => setAssignCmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={assignCmStatus}
              loadingText="Assigning…"
              successText="Assigned"
              onClick={() => void handleAssignManager()}
            >
              Save assignment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {assignCmError && <AlertBanner variant="error" message={assignCmError} />}

          {!cmManualMode && canReadManagers ? (
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-ink">
                Select Case Manager <span className="text-gold">*</span>
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={cmSearch}
                  disabled={assignCmStatus !== "idle"}
                  onChange={(e) => setCmSearch(e.target.value)}
                  placeholder="Search by name, staff ID, or department…"
                  className="h-10 w-full rounded-xl border border-border bg-canvas pl-8.5 pr-3 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
                />
              </div>
              <div
                data-lenis-prevent
                className="max-h-[220px] divide-y divide-border/80 overflow-y-auto rounded-xl border border-border bg-canvas/40"
              >
                {cmListQuery.isLoading ? (
                  <div className="space-y-2 p-3">
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="h-10 w-full rounded-lg" />
                  </div>
                ) : cmListQuery.error ? (
                  <div className="p-4 text-center text-xs text-ink-muted">
                    Could not load managers.{" "}
                    <button
                      type="button"
                      onClick={() => setCmManualMode(true)}
                      className="font-semibold text-ink underline cursor-pointer"
                    >
                      Enter ID manually
                    </button>
                  </div>
                ) : managers.length === 0 ? (
                  <div className="p-5 text-center text-xs text-ink-muted">
                    No active Case Managers found.
                  </div>
                ) : (
                  managers.map((cm) => {
                    const selected = selectedCmId === cm.user_id;
                    return (
                      <button
                        key={cm.user_id}
                        type="button"
                        disabled={assignCmStatus !== "idle"}
                        onClick={() => {
                          setSelectedCmId(cm.user_id);
                          setAssignCmError(null);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer",
                          selected ? "bg-gold-soft/75" : "hover:bg-surface"
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            {cm.full_name}{" "}
                            {cm.staff_code && (
                              <span className="font-mono text-[10px] font-normal text-ink-muted">
                                {cm.staff_code}
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] tabular-nums text-ink-muted">
                            Load: {cm.total_active}/{cm.max_active_cases} (
                            {cm.utilization_pct}%)
                          </p>
                        </div>
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                            selected
                              ? "border-gold bg-gold text-white"
                              : "border-border bg-surface text-transparent"
                          )}
                        >
                          <Check strokeWidth={2.2} className="h-2.5 w-2.5" />
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <Input
              label="Case Manager account ID"
              required
              placeholder="Paste active Case Manager ID"
              value={selectedCmId}
              onChange={(e) => setSelectedCmId(e.target.value)}
              className="font-mono text-xs"
            />
          )}

          <div>
            <label
              htmlFor="assign-cm-reason"
              className="mb-1.5 block text-xs font-semibold text-ink"
            >
              Reason / instructions <span className="text-gold">*</span>
            </label>
            <textarea
              id="assign-cm-reason"
              rows={3}
              value={assignCmReason}
              disabled={assignCmStatus !== "idle"}
              onChange={(e) => setAssignCmReason(e.target.value)}
              placeholder="e.g., Please verify Excel rows and match PDFs before confirmation"
              className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
            />
          </div>
        </div>
      </Modal>

      {/* Inline Row Editor Drawer */}
      <Modal
        open={Boolean(editingRow)}
        onClose={editStatus === "loading" ? () => {} : () => setEditingRow(null)}
        variant="drawer"
        title={editingRow ? `Edit row #${editingRow.row_number}` : "Edit row"}
        subtitle="Update JSON fields or mark the row as skipped, then run Revalidate."
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={editStatus === "loading"}
              onClick={() => setEditingRow(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={editStatus}
              loadingText="Saving…"
              successText="Saved"
              onClick={() => void saveRowEdit()}
            >
              Save row
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {editError && <AlertBanner variant="error" message={editError} />}
          <Checkbox
            checked={editMarkSkipped}
            onChange={(e) => setEditMarkSkipped(e.target.checked)}
            label="Mark row as skipped"
          />
          <textarea
            rows={16}
            value={editJsonText}
            onChange={(e) => setEditJsonText(e.target.value)}
            className="w-full rounded-xl border border-border bg-canvas p-3.5 font-mono text-xs text-ink outline-none focus:border-gold focus:bg-surface"
          />
        </div>
      </Modal>

      {/* Confirm & Create Cases Modal (Zero-UUID Dropdowns) */}
      <Modal
        open={confirmOpen}
        onClose={
          confirmStatus === "loading" ? () => {} : () => setConfirmOpen(false)
        }
        title="Confirm & create cases"
        subtitle="Groups cases into a Bulk Case Folder, promotes matched PDFs to Vault, and queues assignments."
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={confirmStatus === "loading"}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={confirmStatus}
              loadingText="Queueing…"
              successText="Queued"
              onClick={() => void handleConfirmBatch()}
            >
              Confirm batch
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          {currentBatch.invalid_rows > 0 && (
            <AlertBanner
              variant="warning"
              message={`${currentBatch.invalid_rows} invalid row(s) exist. Enable partial import to skip them.`}
            />
          )}
          {(currentBatch.missing_pdf_count ?? 0) > 0 && (
            <AlertBanner
              variant="warning"
              message={`${currentBatch.missing_pdf_count} row(s) have missing PDFs. Enable allow missing PDFs to proceed.`}
            />
          )}

          {folders.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Existing folder
              </label>
              <select
                value={selectedFolderId}
                onChange={(e) => setSelectedFolderId(e.target.value)}
                className="h-10.5 w-full rounded-xl border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
              >
                <option value="">Auto-create new folder</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.folder_code} — {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!selectedFolderId && (
            <Input
              label="New folder name (optional)"
              placeholder="e.g., Organisation — Dec 2026"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
            />
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Case Manager (optional)
              </label>
              {canReadManagers ? (
                <select
                  value={caseManagerId}
                  onChange={(e) => setCaseManagerId(e.target.value)}
                  className="h-10.5 w-full rounded-xl border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
                >
                  <option value="">Auto / Unassigned</option>
                  {managers.map((cm) => (
                    <option key={cm.user_id} value={cm.user_id}>
                      {cm.full_name}
                      {cm.staff_code ? ` · ${cm.staff_code}` : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  placeholder="Account ID"
                  value={caseManagerId}
                  onChange={(e) => setCaseManagerId(e.target.value)}
                  className="font-mono text-xs"
                />
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Arbitrator (optional)
              </label>
              {canBrowseArbs ? (
                <select
                  value={arbitratorId}
                  onChange={(e) => setArbitratorId(e.target.value)}
                  className="h-10.5 w-full rounded-xl border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
                >
                  <option value="">None / Invite later</option>
                  {arbitrators.map((arb) => (
                    <option key={arb.user_id} value={arb.user_id}>
                      {arb.full_name}
                      {arb.staff_code ? ` · ${arb.staff_code}` : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  placeholder="Account ID"
                  value={arbitratorId}
                  onChange={(e) => setArbitratorId(e.target.value)}
                  className="font-mono text-xs"
                />
              )}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-canvas/55 p-3">
            <Checkbox
              checked={allowPartial}
              onChange={(e) => setAllowPartial(e.target.checked)}
              label="Allow partial import (skip invalid rows)"
            />
            <Checkbox
              checked={allowMissingPdfs}
              onChange={(e) => setAllowMissingPdfs(e.target.checked)}
              label="Allow missing PDFs"
            />
            <Checkbox
              checked={registerImmediately}
              onChange={(e) => setRegisterImmediately(e.target.checked)}
              label="Register cases immediately at Stage 01"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Default seat of arbitration"
              value={seat}
              onChange={(e) => setSeat(e.target.value)}
            />
            <Input
              label="Default language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            />
          </div>

          <Input
            label="Reason / note (optional)"
            value={confirmReason}
            onChange={(e) => setConfirmReason(e.target.value)}
          />
        </div>
      </Modal>

      <ReasonModal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={reasonModalMeta.title}
        subtitle={reasonModalMeta.subtitle}
        confirmLabel={reasonModalMeta.confirmLabel}
        confirmVariant={reasonModalMeta.variant}
        minLength={3}
        maxLength={2000}
        onConfirm={handleReasonAction}
      />
    </div>
  );
}