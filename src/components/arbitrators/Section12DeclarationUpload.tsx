"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { motion } from "motion/react";
import { CheckCircle2, FileText, ShieldCheck, Upload, X } from "lucide-react";
import { AlertBanner, Button, type ButtonStatus } from "@/components/ui";
import { useInvalidateArbitrators } from "@/hooks/useArbitrators";
import { arbitratorsApi } from "@/lib/api/arbitrators";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatFileSize } from "@/lib/utils";
import {
  MAX_DECLARATION_BYTES,
  MAX_DECLARATION_MB,
  type ArbitratorAssignmentResponse,
} from "@/types/arbitrators";

export interface Section12DeclarationUploadProps {
  caseId: string;
  disabled?: boolean;
  disabledReason?: string;
  onUploaded?: (
    assignment: ArbitratorAssignmentResponse,
    localSha256: string | null
  ) => void;
}

async function computeFileSha256(file: File): Promise<string | null> {
  try {
    if (typeof window === "undefined" || !window.crypto?.subtle?.digest) {
      return null;
    }
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}

export function Section12DeclarationUpload({
  caseId,
  disabled = false,
  disabledReason,
  onUploaded,
}: Section12DeclarationUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const invalidateArbitrators = useInvalidateArbitrators();

  const [file, setFile] = useState<File | null>(null);
  const [localHash, setLocalHash] = useState<string | null>(null);
  const [hashing, setHashing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [disclosureNotes, setDisclosureNotes] = useState("");
  const [uploadPct, setUploadPct] = useState(0);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");

  const isLocked = disabled || btnStatus !== "idle";

  async function acceptFile(candidate: File | null) {
    setFileError(null);
    setApiError(null);
    setLocalHash(null);

    if (!candidate) {
      setFile(null);
      return;
    }

    const lowerName = candidate.name.toLowerCase();
    const isPdf =
      lowerName.endsWith(".pdf") || candidate.type === "application/pdf";

    if (!isPdf) {
      setFile(null);
      setFileError("Please upload your signed declaration as a PDF file.");
      return;
    }
    if (candidate.size === 0) {
      setFile(null);
      setFileError("The selected file is empty.");
      return;
    }
    if (candidate.size > MAX_DECLARATION_BYTES) {
      setFile(null);
      setFileError(`Declaration PDF must be ${MAX_DECLARATION_MB} MB or smaller.`);
      return;
    }

    setFile(candidate);
    setHashing(true);
    const hash = await computeFileSha256(candidate);
    setLocalHash(hash);
    setHashing(false);
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    void acceptFile(picked);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (isLocked) return;
    const dropped = e.dataTransfer.files?.[0] ?? null;
    void acceptFile(dropped);
  }

  async function handleSubmit() {
    if (!file || isLocked) {
      if (!file) {
        setFileError("Select your signed Section 12(1) PDF to continue.");
      }
      return;
    }

    setApiError(null);
    setFileError(null);
    setUploadPct(0);
    setBtnStatus("loading");

    try {
      const assignment = await arbitratorsApi.uploadDeclaration(caseId, {
        file,
        disclosureNotes: disclosureNotes.trim() || null,
        onUploadProgress: setUploadPct,
      });
      invalidateArbitrators(caseId);
      setBtnStatus("success");
      onUploaded?.(assignment, localHash);
    } catch (err) {
      setBtnStatus("idle");
      setUploadPct(0);
      setApiError(parseApiError(err));
    }
  }

  return (
    <div className="space-y-5">
      {disabled && disabledReason && (
        <AlertBanner variant="info" message={disabledReason} />
      )}

      {apiError && (
        <AlertBanner
          variant={apiError.status === 409 ? "warning" : "error"}
          title={
            apiError.status === 409
              ? "Declaration cannot be uploaded"
              : apiError.status === 413
                ? "File too large"
                : "Upload failed"
          }
          message={apiError.message}
          requestId={apiError.status >= 500 ? apiError.requestId : null}
        />
      )}

      {/* Dropzone */}
      <div>
        <div
          onClick={() => {
            if (!file && !isLocked) inputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isLocked) setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          className={cn(
            "relative rounded-2xl border border-dashed p-5 text-center transition-colors duration-150 sm:p-6",
            !file && !isLocked && "cursor-pointer",
            dragActive
              ? "border-gold bg-gold-soft/55"
              : fileError
                ? "border-red-300 bg-red-50/30"
                : file
                  ? "border-gold/50 bg-canvas/85"
                  : "border-border bg-canvas/60 hover:border-gold/60 hover:bg-surface",
            isLocked && "opacity-65"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            disabled={isLocked}
            onChange={handleInputChange}
            className="sr-only"
            aria-label="Upload signed Section 12(1) declaration PDF"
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

              {!isLocked && (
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
                    aria-label="Remove selected file"
                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <X strokeWidth={1.6} className="h-3.5 w-3.5" />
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
                Drop your signed Section 12(1) PDF here, or click to browse
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                PDF only · Up to {MAX_DECLARATION_MB} MB
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isLocked}
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
                className="mt-3.5"
              >
                Choose PDF file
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

      {/* Disclosure notes */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <label
            htmlFor="sec12-disclosure-notes"
            className="font-medium text-ink"
          >
            Disclosure notes (optional)
          </label>
          <span className="tabular-nums text-[10px] text-ink-muted">
            {disclosureNotes.length} / 2000
          </span>
        </div>
        <textarea
          id="sec12-disclosure-notes"
          rows={3}
          maxLength={2000}
          value={disclosureNotes}
          disabled={isLocked}
          onChange={(e) => setDisclosureNotes(e.target.value)}
          placeholder="Note any disclosures under Section 12(1), or leave blank if you have no conflicts…"
          className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
        />
        <p className="mt-1.5 text-[11px] text-ink-muted">
          Once submitted, this declaration is locked and automatically shared
          with both the claimant and borrower.
        </p>
      </div>

      {/* Upload progress bar */}
      {btnStatus === "loading" && uploadPct > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] tabular-nums text-ink-muted">
            <span>Uploading declaration…</span>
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

      <div className="flex justify-end">
        <Button
          type="button"
          size="md"
          status={btnStatus}
          disabled={disabled || !file || hashing}
          loadingText="Submitting…"
          successText="Signed & unlocked"
          onClick={() => void handleSubmit()}
        >
          <ShieldCheck strokeWidth={1.7} className="h-4 w-4" />
          <span>Sign &amp; unlock Vault</span>
        </Button>
      </div>
    </div>
  );
}