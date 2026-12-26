"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import {
  AlertBanner,
  Button,
  type ButtonStatus,
  type ButtonVariant,
} from "@/components/ui";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { Modal } from "./Modal";

export interface ReasonModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  fieldLabel?: string;
  placeholder?: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  onConfirm: (reason: string) => Promise<void>;
}

export function ReasonModal({
  open,
  onClose,
  title,
  subtitle,
  fieldLabel = "Reason",
  placeholder = "Add a clear note for the case record…",
  confirmLabel,
  confirmVariant = "primary",
  required = true,
  minLength = 3,
  maxLength = 2000,
  onConfirm,
}: ReasonModalProps) {
  const inputId = useId();
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    if (open) {
      setReason("");
      setFieldError(null);
      setApiError(null);
      setStatus("idle");
    }
  }, [open]);

  const trimmedLen = reason.trim().length;
  const remainingMin = required ? Math.max(0, minLength - trimmedLen) : 0;

  async function handleSubmit() {
    if (status !== "idle") return;
    const clean = reason.trim();
    if (required && clean.length < minLength) {
      setFieldError(`Please enter at least ${minLength} characters.`);
      return;
    }

    setFieldError(null);
    setApiError(null);
    setStatus("loading");

    try {
      await onConfirm(clean);
      setStatus("success");
      setTimeout(() => {
        onClose();
      }, 260);
    } catch (err) {
      setStatus("idle");
      setApiError(parseApiError(err));
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void handleSubmit();
    }
  }

  return (
    <Modal
      open={open}
      onClose={status === "loading" ? () => {} : onClose}
      title={title}
      subtitle={subtitle}
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={status === "loading"}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            size="sm"
            status={status}
            loadingText="Saving…"
            successText="Saved"
            onClick={() => void handleSubmit()}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Action failed"
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
            <label htmlFor={inputId} className="font-semibold text-ink">
              {fieldLabel}
              {required && <span className="ml-0.5 text-gold">*</span>}
            </label>
            <span className="tabular-nums text-[10.5px] text-ink-muted">
              {reason.length} / {maxLength}
            </span>
          </div>
          <textarea
            id={inputId}
            autoFocus
            rows={4}
            maxLength={maxLength}
            value={reason}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              setReason(e.target.value);
              if (fieldError) setFieldError(null);
            }}
            placeholder={placeholder}
            disabled={status !== "idle"}
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition-all duration-200 hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
          />
          {fieldError ? (
            <p role="alert" className="pt-1.5 text-[11px] font-medium text-red-600">
              {fieldError}
            </p>
          ) : (
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted">
              <span>
                {remainingMin > 0
                  ? `At least ${minLength} characters required.`
                  : "Recorded in the audit trail."}
              </span>
              <span className="hidden font-mono text-[10px] sm:inline">
                Ctrl + Enter
              </span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}