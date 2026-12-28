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
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronDown,
  FileText,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Button,
  Input,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import {
  useBulkNoticeStages,
  useUploadBulkNoticePdf,
} from "@/hooks/useBulkNotices";
import { useClaimantOrgsList } from "@/hooks/usePlatformUsers";
import { caseImportsApi } from "@/lib/api/caseImports";
import { ApiError, parseApiError } from "@/lib/api/errors";
import {
  BULK_NOTICE_LARGE_FILE_WARN_MB,
  BULK_NOTICE_MAX_UPLOAD_BYTES,
  BULK_NOTICE_MAX_UPLOAD_MB,
  SPLIT_MODE_META,
} from "@/lib/bulkNotices";
import { cn, formatFileSize } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  BulkNoticeBatchResponse,
  BulkNoticeSplitMode,
} from "@/types/bulknotices";

export interface UploadBulkNoticeModalProps {
  open: boolean;
  initialFolderId?: string | null;
  initialOrgId?: string | null;
  initialStageNo?: number;
  onClose: () => void;
  onUploaded?: (batch: BulkNoticeBatchResponse) => void;
}

const FALLBACK_STAGES: Array<{
  stage_no: number;
  doc_type: string;
  label: string;
}> = [
  { stage_no: 2, doc_type: "SEC_21_NOTICE", label: "Section 21 Notice – Invocation" },
  { stage_no: 3, doc_type: "COMMENCEMENT_MEMO", label: "Commencement of Proceedings" },
  { stage_no: 4, doc_type: "SEC_12_DECL", label: "Arbitrator Appt. & Sec 12(1)" },
  { stage_no: 5, doc_type: "PO1", label: "Tribunal & Prelim. Hearing (PO1)" },
  { stage_no: 6, doc_type: "SOC", label: "Statement of Claim (Sec 23)" },
  { stage_no: 7, doc_type: "DEFENCE_FOLLOWUP", label: "Defence / SoD Follow-up" },
  { stage_no: 8, doc_type: "SEC_17_APPLICATION", label: "Interim Relief (Sec 17)" },
  { stage_no: 9, doc_type: "HEARING_NOTICE", label: "Hearing Coordination Notice" },
  { stage_no: 10, doc_type: "INTERIM_ORDER", label: "Interim Orders / Directions" },
  { stage_no: 11, doc_type: "FINAL_AWARD", label: "Final Award (Sec 31)" },
];

export function UploadBulkNoticeModal({
  open,
  initialFolderId = null,
  initialOrgId = null,
  initialStageNo = 2,
  onClose,
  onUploaded,
}: UploadBulkNoticeModalProps) {
  const stageSelectId = useId();
  const orgSelectId = useId();
  const folderSelectId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const canManageOrgs = hasPermission("users:claimants:manage");
  const canReadFolders = hasAnyPermission(
    "imports:batch:read",
    "imports:folder:read:assigned"
  );

  const uploadMutation = useUploadBulkNoticePdf();

  const { data: stagesData } = useBulkNoticeStages(open);
  const stageOptions = useMemo(
    () => (stagesData && stagesData.length > 0 ? stagesData : FALLBACK_STAGES),
    [stagesData]
  );

  const { data: orgsData } = useClaimantOrgsList(
    { is_active: true, limit: 100, offset: 0 },
    open && canManageOrgs,
    5 * 60_000
  );

  const { data: foldersData, isLoading: loadingFolders } = useQuery({
    queryKey: ["case-imports", "folders", "bulk-notice-picker"],
    queryFn: () => caseImportsApi.listFolders({ limit: 100, offset: 0 }),
    enabled: open && canReadFolders,
    staleTime: 60_000,
  });

  const [stageNo, setStageNo] = useState<number>(initialStageNo);
  const [docType, setDocType] = useState<string>("SEC_21_NOTICE");
  const [claimantOrgId, setClaimantOrgId] = useState<string>("");
  const [folderId, setFolderId] = useState<string>("");
  const [splitMode, setSplitMode] = useState<BulkNoticeSplitMode>(
    "FIXED_ANCHOR_VERIFIED"
  );
  const [pagesPerDoc, setPagesPerDoc] = useState<string>("4");
  const [idRegex, setIdRegex] = useState<string>("");
  const [showAdvancedRegex, setShowAdvancedRegex] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (!open) return;
    const validStage =
      initialStageNo >= 2 && initialStageNo <= 11 ? initialStageNo : 2;
    const meta = stageOptions.find((s) => s.stage_no === validStage);
    setStageNo(validStage);
    setDocType(meta?.doc_type ?? "SEC_21_NOTICE");
    setClaimantOrgId(initialOrgId ?? "");
    setFolderId(initialFolderId ?? "");
    setSplitMode("FIXED_ANCHOR_VERIFIED");
    setPagesPerDoc("4");
    setIdRegex("");
    setShowAdvancedRegex(false);
    setFile(null);
    setDragActive(false);
    setUploadPct(0);
    setBtnStatus("idle");
    setApiError(null);
  }, [open, initialFolderId, initialOrgId, initialStageNo, stageOptions]);

  const folderOptions = useMemo(() => {
    const all = foldersData?.items ?? [];
    if (!claimantOrgId) return all;
    return all.filter((f) => {
      const fOrgId = (f as { client_org_id?: string | null }).client_org_id;
      return !fOrgId || fOrgId === claimantOrgId;
    });
  }, [foldersData, claimantOrgId]);

  const isLargeFile =
    file !== null && file.size > BULK_NOTICE_LARGE_FILE_WARN_MB * 1024 * 1024;

  function handleStageChange(nextStage: number) {
    setStageNo(nextStage);
    const meta = stageOptions.find((s) => s.stage_no === nextStage);
    if (meta) {
      setDocType(meta.doc_type);
    }
  }

  function validateAndSetFile(picked: File | null) {
    setApiError(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (!picked.name.toLowerCase().endsWith(".pdf")) {
      const msg = "Only PDF files (.pdf) are supported for bulk notice splitting.";
      setApiError(
        new ApiError({ status: 422, code: "VALIDATION_ERROR", message: msg })
      );
      toast.error(msg);
      return;
    }
    if (picked.size <= 0) {
      const msg = "Selected PDF file is empty.";
      setApiError(
        new ApiError({ status: 422, code: "VALIDATION_ERROR", message: msg })
      );
      toast.error(msg);
      return;
    }
    if (picked.size > BULK_NOTICE_MAX_UPLOAD_BYTES) {
      const msg = `Master PDF exceeds the ${BULK_NOTICE_MAX_UPLOAD_MB} MB limit.`;
      setApiError(
        new ApiError({ status: 413, code: "VALIDATION_ERROR", message: msg })
      );
      toast.error(msg);
      return;
    }
    setFile(picked);
  }

  function handleFilePick(e: ChangeEvent<HTMLInputElement>) {
    validateAndSetFile(e.target.files?.[0] ?? null);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (btnStatus !== "idle") return;
    validateAndSetFile(e.dataTransfer.files?.[0] ?? null);
  }

  async function handleSubmit() {
    if (!file) {
      toast.error("Select a master PDF file first.");
      return;
    }

    let parsedPagesPerDoc: number | null = null;
    if (splitMode === "FIXED_ANCHOR_VERIFIED") {
      const n = Number(pagesPerDoc);
      if (!Number.isInteger(n) || n < 1) {
        toast.error("Pages per notice must be a whole number >= 1.");
        return;
      }
      parsedPagesPerDoc = n;
    }

    const trimmedRegex = idRegex.trim();
    if (trimmedRegex) {
      try {
        new RegExp(trimmedRegex, "i");
      } catch (regexErr) {
        toast.error(
          `Invalid regex pattern: ${
            regexErr instanceof Error ? regexErr.message : "check syntax"
          }`
        );
        return;
      }
    }

    setApiError(null);
    setUploadPct(0);
    setBtnStatus("loading");

    try {
      const created = await uploadMutation.mutateAsync({
        file,
        stage_no: stageNo,
        doc_type: docType.trim().toUpperCase() || null,
        claimant_org_id: claimantOrgId || null,
        folder_id: folderId || null,
        split_mode: splitMode,
        pages_per_doc: parsedPagesPerDoc,
        id_regex: trimmedRegex || null,
        onUploadProgress: setUploadPct,
      });
      setBtnStatus("success");
      toast.success(`Uploaded ${created.batch_code}. Split & verification queued.`);
      setTimeout(() => {
        onUploaded?.(created);
      }, 240);
    } catch (err) {
      setBtnStatus("idle");
      setUploadPct(0);
      setApiError(parseApiError(err));
    }
  }

  return (
    <Modal
      open={open}
      onClose={btnStatus === "loading" ? () => {} : onClose}
      title="Upload master notice PDF"
      subtitle="Gate 1 splits the combined PDF and verifies every slice against live cases before anything is sent."
      size="lg"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={btnStatus === "loading"}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            status={btnStatus}
            disabled={!file}
            loadingText="Uploading…"
            successText="Queued"
            onClick={() => void handleSubmit()}
          >
            <Upload strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>Upload &amp; verify PDF</span>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not upload master PDF"
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        {/* Stage & Vault Doc Type */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={stageSelectId}
              className="mb-1.5 block text-xs font-semibold text-ink"
            >
              Target workflow stage <span className="text-gold">*</span>
            </label>
            <select
              id={stageSelectId}
              value={stageNo}
              disabled={btnStatus !== "idle"}
              onChange={(e) => handleStageChange(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
            >
              {stageOptions.map((s) => (
                <option key={s.stage_no} value={s.stage_no}>
                  Stage {String(s.stage_no).padStart(2, "0")} — {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Input
              label="Vault doc type tag"
              value={docType}
              disabled={btnStatus !== "idle"}
              onChange={(e) => setDocType(e.target.value.toUpperCase())}
              placeholder="SEC_21_NOTICE"
            />
            <p className="mt-1 text-[10.5px] text-ink-muted">
              Auto-matched to workflow gatekeeper code; edit only if intentional.
            </p>
          </div>
        </div>

        {/* Scope: Org + Bulk Case Folder */}
        {(canManageOrgs || canReadFolders) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {canManageOrgs && (
              <div>
                <label
                  htmlFor={orgSelectId}
                  className="mb-1.5 block text-xs font-semibold text-ink"
                >
                  Client organization (scope)
                </label>
                <select
                  id={orgSelectId}
                  value={claimantOrgId}
                  disabled={btnStatus !== "idle"}
                  onChange={(e) => {
                    setClaimantOrgId(e.target.value);
                    setFolderId("");
                  }}
                  className="h-11 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
                >
                  <option value="">All organizations</option>
                  {(orgsData?.items ?? []).map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.code})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10.5px] text-ink-muted">
                  Recommended so Loan IDs cannot cross-match another client.
                </p>
              </div>
            )}

            {canReadFolders && (
              <div>
                <label
                  htmlFor={folderSelectId}
                  className="mb-1.5 block text-xs font-semibold text-ink"
                >
                  Bulk case folder (optional)
                </label>
                <select
                  id={folderSelectId}
                  value={folderId}
                  disabled={btnStatus !== "idle" || loadingFolders}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setFolderId(nextId);
                    const picked = folderOptions.find((f) => f.id === nextId);
                    const pickedOrgId = picked
                      ? (picked as { client_org_id?: string | null }).client_org_id
                      : null;
                    if (pickedOrgId && !claimantOrgId) {
                      setClaimantOrgId(pickedOrgId);
                    }
                  }}
                  className="h-11 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
                >
                  <option value="">
                    {loadingFolders ? "Loading folders…" : "All cases in scope"}
                  </option>
                  {folderOptions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.folder_code} — {f.name}
                      {f.client_org_name ? ` (${f.client_org_name})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Split Mode Selector */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink">Split &amp; verification mode</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(["FIXED_ANCHOR_VERIFIED", "DYNAMIC_ANCHOR"] as const).map(
              (mode) => {
                const active = splitMode === mode;
                const meta = SPLIT_MODE_META[mode];
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={btnStatus !== "idle"}
                    onClick={() => setSplitMode(mode)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors cursor-pointer",
                      active
                        ? "border-gold/60 bg-gold-soft/40"
                        : "border-border bg-canvas/50 hover:border-gold/40 hover:bg-surface"
                    )}
                  >
                    <p className="text-xs font-semibold text-ink">{meta.label}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                      {meta.description}
                    </p>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Mode-specific Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {splitMode === "FIXED_ANCHOR_VERIFIED" && (
            <div>
              <Input
                label="Pages per notice *"
                type="number"
                min={1}
                disabled={btnStatus !== "idle"}
                value={pagesPerDoc}
                onChange={(e) => setPagesPerDoc(e.target.value)}
                placeholder="4"
              />
              <p className="mt-1 text-[10.5px] text-ink-muted">
                Example: 4 cases × 4 pages = 16-page master PDF. Page-bleed is still checked on every slice.
              </p>
            </div>
          )}

          <div
            className={cn(
              splitMode === "DYNAMIC_ANCHOR" ? "sm:col-span-2" : "flex items-end"
            )}
          >
            {splitMode === "DYNAMIC_ANCHOR" || showAdvancedRegex ? (
              <div className="w-full">
                <Input
                  label="Custom Loan ID / Case No regex (optional)"
                  disabled={btnStatus !== "idle"}
                  value={idRegex}
                  onChange={(e) => setIdRegex(e.target.value)}
                  placeholder="e.g., Loan\s*ID[:\s]+([A-Z0-9/_-]+)"
                />
                <p className="mt-1 text-[10.5px] text-ink-muted">
                  Leave blank to use default Loan Account No / LAN / Case No / IIDRC-YYYY-XXXX matchers.
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAdvancedRegex(true)}
                className="inline-flex h-11 items-center gap-1.5 text-xs font-medium text-gold-hover hover:underline underline-offset-4 cursor-pointer"
              >
                <ChevronDown strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Use custom Loan ID regex (optional)</span>
              </button>
            )}
          </div>
        </div>

        {/* PDF Dropzone */}
        <div
          onClick={() => {
            if (!file && btnStatus === "idle") {
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (btnStatus === "idle") setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          className={cn(
            "rounded-2xl border border-dashed p-5 text-center transition-colors",
            !file && btnStatus === "idle" && "cursor-pointer",
            dragActive
              ? "border-gold bg-gold-soft/50"
              : file
                ? "border-gold/50 bg-canvas/85"
                : "border-border bg-canvas/60 hover:border-gold/60 hover:bg-surface"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="sr-only"
            onChange={handleFilePick}
          />

          {file ? (
            <div className="flex flex-col items-center justify-between gap-3 text-left sm:flex-row">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-hover">
                  <FileText strokeWidth={1.5} className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    {file.name}
                  </p>
                  <p className="text-[11px] tabular-nums text-ink-muted">
                    {formatFileSize(file.size)} · Ready for dry-run split
                  </p>
                </div>
              </div>
              {btnStatus === "idle" && (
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
                    onClick={() => setFile(null)}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <FileText
                strokeWidth={1.5}
                className="mx-auto h-6 w-6 text-ink-muted"
              />
              <p className="mt-2 text-xs font-semibold text-ink">
                Drop the combined mail-merge PDF here, or click to browse
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                .pdf only · Max {BULK_NOTICE_MAX_UPLOAD_MB} MB · Scanned pages are flagged for manual review
              </p>
            </>
          )}
        </div>

        {isLargeFile && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2.5 text-[11.5px] text-amber-900">
            <AlertTriangle
              strokeWidth={1.5}
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            />
            <p>
              This PDF exceeds {BULK_NOTICE_LARGE_FILE_WARN_MB} MB. Large uploads
              generally take longer to split and can strain low-memory worker
              instances.
            </p>
          </div>
        )}

        {btnStatus === "loading" && uploadPct > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[10.5px] tabular-nums text-ink-muted">
              <span>Uploading master PDF…</span>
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
  );
}