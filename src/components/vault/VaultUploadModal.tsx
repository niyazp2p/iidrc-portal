"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { motion } from "motion/react";
import { FileText, Upload, X } from "lucide-react";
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
import {
  ALLOWED_DOC_ACCEPT,
  ALLOWED_DOC_EXTENSIONS,
} from "@/lib/constants";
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
  "h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60";

export function VaultUploadModal({
  open,
  caseId,
  defaultStageNo = 1,
  defaultDocType = "EVIDENCE",
  parentDoc = null,
  onClose,
  onUploaded,
}: VaultUploadModalProps) {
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
          ? `Creates a new version linked to ${parentDoc.original_filename} (v${parentDoc.version_no}).`
          : "Files are fingerprinted with SHA-256 and stored in tamper-evident Vault storage."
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
            loadingText="Uploading..."
            successText="Uploaded"
            onClick={() => void handleSubmit()}
          >
            <Upload strokeWidth={1.6} className="h-3.5 w-3.5" />
            <span>{parentDoc ? "Upload addendum" : "Upload document"}</span>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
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
              htmlFor="vault-stage-select"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Stage
            </label>
            <select
              id="vault-stage-select"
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
              htmlFor="vault-doctype-select"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Document type
            </label>
            <select
              id="vault-doctype-select"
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
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-ink">
              Visibility
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                ["SHARED_WITH_PARTIES", "INTERNAL_ONLY"] as const
              ).map((opt) => {
                const active = visibility === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={busy}
                    onClick={() => setVisibility(opt)}
                    className={cn(
                      "rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                      active
                        ? "border-gold/45 bg-gold-soft/55"
                        : "border-border bg-canvas/60 hover:bg-surface"
                    )}
                  >
                    <p className="text-xs font-medium text-ink">
                      {VISIBILITY_META[opt].label}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-ink-muted">
                      {VISIBILITY_META[opt].description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5 text-xs">
            <span className="text-ink-muted">Visibility</span>
            <Badge variant="gold" size="sm">
              Shared with parties
            </Badge>
          </div>
        )}

        {/* Dropzone */}
        <div>
          <div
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
              "rounded-2xl border border-dashed p-5 text-center transition-colors",
              dragActive
                ? "border-gold bg-gold-soft/50"
                : fileError
                  ? "border-red-300 bg-red-50/30"
                  : file
                    ? "border-gold/45 bg-canvas/80"
                    : "border-border bg-canvas/55 hover:border-gold/55"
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
                <div className="flex min-w-0 items-start gap-3">
                  <FileText
                    strokeWidth={1.5}
                    className="mt-0.5 h-5 w-5 shrink-0 text-gold-hover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">
                      {file.name}
                    </p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                      {formatFileSize(file.size)}
                      {hashing && " · Calculating SHA-256..."}
                    </p>
                    {localHash && (
                      <p
                        className="mt-1 truncate font-mono text-[10px] text-ink-muted"
                        title={localHash}
                      >
                        SHA-256: {localHash}
                      </p>
                    )}
                  </div>
                </div>

                {!busy && (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setLocalHash(null);
                      setFileError(null);
                    }}
                    className="inline-flex h-8 shrink-0 items-center gap-1 self-start rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <X strokeWidth={1.6} className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <Upload strokeWidth={1.5} className="h-6 w-6 text-ink-muted" />
                <p className="mt-2.5 text-xs font-medium text-ink">
                  Drop a file here or browse from your device
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  PDF, DOC/DOCX, images, XLSX, CSV, or ZIP · Max{" "}
                  {MAX_VAULT_UPLOAD_MB} MB
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => inputRef.current?.click()}
                  className="mt-4"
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
            <div className="flex justify-between text-[10px] tabular-nums text-ink-muted">
              <span>Uploading to Vault...</span>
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