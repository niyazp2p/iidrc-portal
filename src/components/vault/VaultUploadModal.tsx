"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { motion } from "motion/react";
import {
  CheckCircle2,
  FilePlus2,
  FileText,
  Globe,
  Lock,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { useInvalidateVault } from "@/hooks/useVault";
import { vaultApi } from "@/lib/api/vault";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { ALLOWED_DOC_ACCEPT, ALLOWED_DOC_EXTENSIONS } from "@/lib/constants";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatFileSize } from "@/lib/utils";
import {
  computeBrowserSha256,
  VAULT_DOC_TYPE_PRESETS,
  VISIBILITY_META,
} from "@/lib/vault";
import { STAGE_CATALOG_META } from "@/lib/workflow";
import { useAuthStore } from "@/stores/authStore";
import {
  MAX_VAULT_UPLOAD_BYTES,
  MAX_VAULT_UPLOAD_MB,
  type DocumentVisibility,
  type VaultDocumentResponse,
} from "@/types/vault";

export interface VaultUploadModalProps {
  open: boolean;
  caseId: string;
  defaultStageNo?: number;
  defaultDocType?: string;
  /** When provided, uploads as a versioned addendum linked to this document. */
  parentDoc?: VaultDocumentResponse | null;
  onClose: () => void;
  onUploaded?: (doc: VaultDocumentResponse) => void;
}

const SELECT_CLASS =
  "h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none transition-all duration-200 hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60";

export function VaultUploadModal({
  open,
  caseId,
  defaultStageNo = 1,
  defaultDocType = "EVIDENCE",
  parentDoc = null,
  onClose,
  onUploaded,
}: VaultUploadModalProps) {
  const stageSelectId = useId();
  const docTypeSelectId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const invalidateVault = useInvalidateVault();
  const hasRole = useAuthStore((s) => s.hasRole);

  const isStaff = hasRole("SUPER_ADMIN", "ADMIN", "CASE_MANAGER");

  const [stageNo, setStageNo] = useState(defaultStageNo);
  const [docTypeSelect, setDocTypeSelect] = useState(defaultDocType);
  const [customDocType, setCustomDocType] = useState("");
  const [visibility, setVisibility] = useState<DocumentVisibility>(
    "SHARED_WITH_PARTIES"
  );

  const [file, setFile] = useState<File | null>(null);
  const [localHash, setLocalHash] = useState<string | null>(null);
  const [hashing, setHashing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    if (!open) return;

    const targetStage = parentDoc?.stage_no ?? defaultStageNo;
    const rawType = (parentDoc?.doc_type ?? defaultDocType).toUpperCase();
    const isPreset = VAULT_DOC_TYPE_PRESETS.some((p) => p.value === rawType);

    setStageNo(Math.min(11, Math.max(1, targetStage)));
    setDocTypeSelect(isPreset ? rawType : "__CUSTOM__");
    setCustomDocType(isPreset ? "" : rawType);
    setVisibility(
      isStaff && parentDoc?.visibility
        ? parentDoc.visibility
        : "SHARED_WITH_PARTIES"
    );

    setFile(null);
    setLocalHash(null);
    setHashing(false);
    setFileError(null);
    setUploadPct(0);
    setApiError(null);
    setBtnStatus("idle");
  }, [open, parentDoc, defaultStageNo, defaultDocType, isStaff]);

  const resolvedDocType =
    docTypeSelect === "__CUSTOM__"
      ? customDocType.trim().toUpperCase().replace(/\s+/g, "_")
      : docTypeSelect;

  async function acceptFile(candidate: File | null) {
    setFileError(null);
    setApiError(null);
    setLocalHash(null);

    if (!candidate) {
      setFile(null);
      return;
    }

    const lower = candidate.name.toLowerCase();
    const extOk = ALLOWED_DOC_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!extOk) {
      setFile(null);
      setFileError(
        `Unsupported file type. Allowed: ${ALLOWED_DOC_EXTENSIONS.join(", ")}`
      );
      return;
    }
    if (candidate.size === 0) {
      setFile(null);
      setFileError("Selected file is empty.");
      return;
    }
    if (candidate.size > MAX_VAULT_UPLOAD_BYTES) {
      setFile(null);
      setFileError(`File exceeds the ${MAX_VAULT_UPLOAD_MB} MB Vault limit.`);
      return;
    }

    setFile(candidate);
    setHashing(true);
    const hash = await computeBrowserSha256(candidate);
    setLocalHash(hash);
    setHashing(false);
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    void acceptFile(e.target.files?.[0] ?? null);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (btnStatus !== "idle") return;
    void acceptFile(e.dataTransfer.files?.[0] ?? null);
  }

  async function handleSubmit() {
    if (!file) {
      setFileError("Choose a file to upload.");
      return;
    }
    if (resolvedDocType.length < 2) {
      setFileError("Enter a document type label (at least 2 characters).");
      return;
    }

    setFileError(null);
    setApiError(null);
    setUploadPct(0);
    setBtnStatus("loading");

    try {
      const payload = {
        file,
        stageNo,
        docType: resolvedDocType,
        visibility: isStaff ? visibility : ("SHARED_WITH_PARTIES" as const),
        onUploadProgress: setUploadPct,
      };

      const saved = parentDoc
        ? await vaultApi.uploadAddendum(parentDoc.id, payload)
        : await vaultApi.uploadDocument(caseId, payload);

      invalidateVault(caseId);
      setBtnStatus("success");
      toast.success(
        parentDoc
          ? `Addendum v${saved.version_no} uploaded to Stage ${String(saved.stage_no).padStart(2, "0")}.`
          : `Uploaded to Stage ${String(saved.stage_no).padStart(2, "0")}.`
      );
      onUploaded?.(saved);
      setTimeout(onClose, 260);
    } catch (err) {
      setBtnStatus("idle");
      setUploadPct(0);
      setApiError(parseApiError(err));
    }
  }

  const busy = btnStatus === "loading";

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={parentDoc ? "Upload addendum" : "Upload to Case Vault"}
      subtitle={
        parentDoc
          ? "Adds a new version without replacing or deleting the original record."
          : "Every file is sealed with a tamper-proof fingerprint upon upload."
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            status={btnStatus}
            disabled={!file || hashing}
            loadingText="Uploading…"
            successText="Uploaded"
            onClick={() => void handleSubmit()}
          >
            <Upload strokeWidth={1.65} className="h-3.5 w-3.5" />
            <span>{parentDoc ? "Upload addendum" : "Upload document"}</span>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {parentDoc && (
          <div className="flex items-start gap-2.5 rounded-xl border border-gold/40 bg-gold-soft/45 px-3.5 py-2.5 text-xs">
            <FilePlus2
              strokeWidth={1.65}
              className="mt-0.5 h-4 w-4 shrink-0 text-gold-hover"
            />
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                New version (v{parentDoc.version_no + 1})
              </p>
              <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                Linked to {parentDoc.original_filename} (v{parentDoc.version_no})
              </p>
            </div>
          </div>
        )}

        {apiError && (
          <AlertBanner
            variant={
              apiError.isVaultLocked || apiError.isNeutralityGate
                ? "warning"
                : "error"
            }
            title={
              apiError.isVaultLocked
                ? "Vault is locked"
                : apiError.isNeutralityGate
                  ? "Section 12(1) declaration required"
                  : "Upload failed"
            }
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        {/* Stage & Doc Type */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={stageSelectId}
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Stage
            </label>
            <select
              id={stageSelectId}
              value={stageNo}
              disabled={busy}
              onChange={(e) => setStageNo(Number(e.target.value))}
              className={SELECT_CLASS}
            >
              {Object.values(STAGE_CATALOG_META).map((meta) => (
                <option key={meta.stageNo} value={meta.stageNo}>
                  {String(meta.stageNo).padStart(2, "0")} · {meta.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={docTypeSelectId}
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Document type
            </label>
            <select
              id={docTypeSelectId}
              value={docTypeSelect}
              disabled={busy}
              onChange={(e) => {
                const next = e.target.value;
                setDocTypeSelect(next);
                const preset = VAULT_DOC_TYPE_PRESETS.find(
                  (p) => p.value === next
                );
                if (!parentDoc && preset?.defaultStage) {
                  setStageNo(preset.defaultStage);
                }
              }}
              className={SELECT_CLASS}
            >
              {VAULT_DOC_TYPE_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
              <option value="__CUSTOM__">Custom type…</option>
            </select>
          </div>
        </div>

        {docTypeSelect === "__CUSTOM__" && (
          <Input
            label="Custom document type"
            required
            maxLength={48}
            placeholder="e.g., BOARD_RESOLUTION"
            value={customDocType}
            disabled={busy}
            className="font-mono text-xs uppercase"
            onChange={(e) => setCustomDocType(e.target.value.toUpperCase())}
          />
        )}

        {/* Visibility */}
        {isStaff ? (
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">
              Visibility
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(["SHARED_WITH_PARTIES", "INTERNAL_ONLY"] as const).map(
                (opt) => {
                  const active = visibility === opt;
                  const Icon = opt === "INTERNAL_ONLY" ? Lock : Globe;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={busy}
                      onClick={() => setVisibility(opt)}
                      className={cn(
                        "rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer disabled:opacity-60",
                        active
                          ? "border-gold bg-gold-soft/55 ring-2 ring-gold/15"
                          : "border-border bg-canvas/55 hover:border-ink/25 hover:bg-surface"
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                        <Icon
                          strokeWidth={1.65}
                          className={cn(
                            "h-3.5 w-3.5",
                            active ? "text-gold-hover" : "text-ink-muted"
                          )}
                        />
                        <span>{VISIBILITY_META[opt].label}</span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] leading-snug text-ink-muted">
                        {VISIBILITY_META[opt].description}
                      </p>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-ink-muted">Visibility</span>
            <Badge variant="gold" size="sm">
              Shared with parties
            </Badge>
          </div>
        )}

        {/* Dropzone */}
        <div>
          <div
            onClick={() => {
              if (!file && !busy) inputRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setDragActive(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragActive(false);
            }}
            onDrop={handleDrop}
            className={cn(
              "rounded-2xl border border-dashed p-5 text-center transition-colors duration-150",
              !file && !busy && "cursor-pointer",
              dragActive
                ? "border-gold bg-gold-soft/50"
                : fileError
                  ? "border-red-300 bg-red-50/30"
                  : file
                    ? "border-gold/50 bg-canvas/85"
                    : "border-border bg-canvas/55 hover:border-gold/60 hover:bg-surface"
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ALLOWED_DOC_ACCEPT}
              disabled={busy}
              onChange={handleInputChange}
              className="sr-only"
              aria-label="Choose document to upload"
            />

            {file ? (
              <div className="flex flex-col gap-3 text-left sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-hover">
                    <FileText strokeWidth={1.65} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">
                      {file.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-ink-muted">
                      <span>{formatFileSize(file.size)}</span>
                      {hashing && <span>· Checking file…</span>}
                      {localHash && (
                        <span
                          title={`SHA-256: ${localHash}`}
                          className="inline-flex items-center gap-1 font-medium text-emerald-700"
                        >
                          <CheckCircle2 strokeWidth={1.75} className="h-3 w-3" />
                          Ready &amp; verified
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {!busy && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:border-gold/55 cursor-pointer"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setLocalHash(null);
                        setFileError(null);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <X strokeWidth={1.65} className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink-muted">
                  <Upload strokeWidth={1.6} className="h-4.5 w-4.5" />
                </div>
                <p className="mt-3 text-xs font-semibold text-ink">
                  Drop a file here, or click to browse
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  PDF, DOC/DOCX, images, XLSX, CSV, or ZIP · Up to{" "}
                  {MAX_VAULT_UPLOAD_MB} MB
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                  }}
                  className="mt-3.5"
                >
                  Choose file
                </Button>
              </div>
            )}
          </div>

          {fileError && (
            <p role="alert" className="pt-1.5 text-[11px] font-medium text-red-600">
              {fileError}
            </p>
          )}
        </div>

        {/* Upload progress */}
        {busy && uploadPct > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[10.5px] tabular-nums text-ink-muted">
              <span>Uploading to Vault…</span>
              <span>{uploadPct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-border/80">
              <motion.div
                initial={false}
                animate={{ width: `${uploadPct}%` }}
                transition={{ duration: 0.2, ease: EASE_SLEEK }}
                className="h-full rounded-full bg-gold"
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}