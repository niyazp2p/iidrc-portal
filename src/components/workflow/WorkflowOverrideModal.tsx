"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { AlertBanner, Button, type ButtonStatus } from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { workflowApi } from "@/lib/api/workflow";
import { STAGE_CATALOG_META } from "@/lib/workflow";
import type { WorkflowOverviewResponse } from "@/types/workflow";

export interface WorkflowOverrideModalProps {
  open: boolean;
  caseId: string;
  currentStage: number;
  onClose: () => void;
  onOverridden: (next: WorkflowOverviewResponse) => void;
}

export function WorkflowOverrideModal({
  open,
  caseId,
  currentStage,
  onClose,
  onOverridden,
}: WorkflowOverrideModalProps) {
  const stageId = useId();
  const reasonId = useId();

  const [targetStage, setTargetStage] = useState(1);
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    if (!open) return;
    setTargetStage(Math.min(11, Math.max(1, currentStage)));
    setReason("");
    setFieldError(null);
    setApiError(null);
    setStatus("idle");
  }, [open, currentStage]);

  const remainingMin = Math.max(0, 10 - reason.trim().length);
  const isJumping = targetStage !== currentStage;

  async function handleSubmit() {
    if (status !== "idle") return;
    const clean = reason.trim();
    if (clean.length < 10) {
      setFieldError("Enter a detailed reason (at least 10 characters).");
      return;
    }

    setFieldError(null);
    setApiError(null);
    setStatus("loading");

    try {
      const updated = await workflowApi.overrideStage(caseId, {
        target_stage: targetStage,
        reason: clean,
      });
      setStatus("success");
      onOverridden(updated);
      setTimeout(onClose, 260);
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
      title="Override workflow stage"
      subtitle="Super Admin control to mark a stage as overridden regardless of gatekeeper checks."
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
            variant="dark"
            size="sm"
            status={status}
            loadingText="Applying…"
            successText="Overridden"
            onClick={() => void handleSubmit()}
          >
            <ShieldAlert strokeWidth={1.6} className="h-3.5 w-3.5" />
            <span>Apply override</span>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <AlertBanner
          variant="warning"
          title="Permanent audit entry"
          message="This action bypasses document gatekeepers and Vault lock checks. Your staff ID and reason are recorded in the immutable audit chain."
        />

        {apiError && (
          <AlertBanner
            variant="error"
            title="Override failed"
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor={stageId} className="text-xs font-semibold text-ink">
              Target stage <span className="text-gold">*</span>
            </label>
            {isJumping && (
              <span className="inline-flex items-center gap-1 rounded-full border border-gold/35 bg-gold-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-hover">
                S{String(currentStage).padStart(2, "0")}
                <ArrowRight className="h-2.5 w-2.5" />
                S{String(targetStage).padStart(2, "0")}
              </span>
            )}
          </div>
          <select
            id={stageId}
            value={targetStage}
            disabled={status !== "idle"}
            onChange={(e) => setTargetStage(Number(e.target.value))}
            className="h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none transition hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15"
          >
            {Object.values(STAGE_CATALOG_META).map((meta) => (
              <option key={meta.stageNo} value={meta.stageNo}>
                Stage {String(meta.stageNo).padStart(2, "0")} — {meta.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor={reasonId} className="font-semibold text-ink">
              Reason <span className="text-gold">*</span>
            </label>
            <span className="tabular-nums text-[10.5px] text-ink-muted">
              {reason.length} / 1500
            </span>
          </div>
          <textarea
            id={reasonId}
            autoFocus
            rows={4}
            maxLength={1500}
            value={reason}
            disabled={status !== "idle"}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              setReason(e.target.value);
              if (fieldError) setFieldError(null);
            }}
            placeholder="Explain why this stage is being overridden (min 10 characters)…"
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
          />
          {fieldError ? (
            <p role="alert" className="pt-1.5 text-[11px] font-medium text-red-600">
              {fieldError}
            </p>
          ) : (
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted">
              <span>
                {remainingMin > 0
                  ? `${remainingMin} more character${remainingMin === 1 ? "" : "s"} needed.`
                  : "Ready to record in audit log."}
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