"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Mail,
  MessageSquare,
  Send,
  Smartphone,
  Truck,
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
import {
  useBulkNoticeStages,
  useConfirmBulkNoticeBatch,
} from "@/hooks/useBulkNotices";
import { useVendorsList } from "@/hooks/useVendors";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  CHANNEL_META,
  COURIER_SERVICE_MODE_OPTIONS,
  TEMPLATE_PLACEHOLDERS,
} from "@/lib/bulkNotices";
import { cn } from "@/lib/utils";
import { VENDOR_CATEGORY_LABELS } from "@/lib/vendors";
import { useAuthStore } from "@/stores/authStore";
import type {
  BulkCourierServiceMode,
  BulkNoticeBatchResponse,
  BulkNoticeChannel,
  BulkNoticeConfirmRequest,
  BulkNoticeConfirmResponse,
} from "@/types/bulknotices";

export interface ConfirmBulkDispatchModalProps {
  open: boolean;
  batch: BulkNoticeBatchResponse | null;
  onClose: () => void;
  onConfirmed?: (res: BulkNoticeConfirmResponse) => void;
}

const DIGITAL_CHANNELS: Array<{
  id: Exclude<BulkNoticeChannel, "COURIER">;
  label: string;
  icon: typeof Mail;
}> = [
  { id: "EMAIL", label: "Email", icon: Mail },
  { id: "WHATSAPP", label: "WhatsApp", icon: MessageSquare },
  { id: "SMS", label: "SMS", icon: Smartphone },
];

export function ConfirmBulkDispatchModal({
  open,
  batch,
  onClose,
  onConfirmed,
}: ConfirmBulkDispatchModalProps) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAssignCourier = hasPermission("courier:dispatch:assign");

  const confirmMutation = useConfirmBulkNoticeBatch(batch?.id ?? "");
  const { data: stagesData } = useBulkNoticeStages(open);

  const { data: vendorsData, isLoading: loadingVendors } = useVendorsList(
    { status: "ACTIVE", limit: 100 },
    open && canAssignCourier
  );
  const activeVendors = useMemo(() => vendorsData?.items ?? [], [vendorsData]);

  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [channels, setChannels] = useState<BulkNoticeChannel[]>([
    "EMAIL",
    "WHATSAPP",
    "SMS",
  ]);
  const [templateCode, setTemplateCode] = useState("");
  const [templateEdited, setTemplateEdited] = useState(false);
  const [subjectHeader, setSubjectHeader] = useState("");
  const [bodyPreview, setBodyPreview] = useState("");
  const [allowPartial, setAllowPartial] = useState(false);

  const [vendorId, setVendorId] = useState("");
  const [serviceMode, setServiceMode] =
    useState<BulkCourierServiceMode>("PRIVATE");

  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);

  const batchId = batch?.id ?? "";
  const batchStageNo = batch?.stage_no ?? 2;
  const batchStageLabel = batch?.stage_label ?? `Stage ${String(batchStageNo).padStart(2, "0")}`;

  useEffect(() => {
    if (!open || !batchId) return;
    setApiError(null);
    setBtnStatus("idle");
    setAllowPartial(false);
    setTemplateEdited(false);
    setVendorId("");
    setServiceMode("PRIVATE");

    const defaultChannels: BulkNoticeChannel[] = ["EMAIL", "WHATSAPP", "SMS"];
    if (batchStageNo === 2 && canAssignCourier) {
      defaultChannels.push("COURIER");
    }
    setChannels(defaultChannels);

    const stageStr = String(batchStageNo).padStart(2, "0");
    if (batchStageNo === 2) {
      setTemplateCode("SEC_21_INVOCATION");
      setSubjectHeader("[{case_no}] Section 21 Notice of Invocation (Loan {loan_id})");
      setBodyPreview(
        "Dear {borrower_name},\n\nPlease find attached the formal Section 21 Notice of Invocation of Arbitration issued under the Arbitration and Conciliation Act, 1996 for Case {case_no} (Loan ID: {loan_id}). Review the complete record in your IIDRC Case Portal."
      );
    } else {
      setTemplateCode(`STAGE_${stageStr}_NOTICE`);
      setSubjectHeader("[{case_no}] Stage {stage_no} Arbitration Notice (Loan {loan_id})");
      setBodyPreview(
        "Dear {borrower_name},\n\nAn official document for Stage {stage_no} (" +
          batchStageLabel +
          ") has been uploaded to Case {case_no} (Loan ID: {loan_id}). Please review the attached notice or open your IIDRC Case Portal."
      );
    }
  }, [open, batchId, batchStageNo, batchStageLabel, canAssignCourier]);

  useEffect(() => {
    if (!open || !batchId || templateEdited || !stagesData) return;
    const match = stagesData.find((s) => s.stage_no === batchStageNo);
    if (match?.default_template_code) {
      setTemplateCode(match.default_template_code);
    }
  }, [open, batchId, batchStageNo, stagesData, templateEdited]);

  const courierSelected = channels.includes("COURIER");
  const hasIssues = (batch?.issue_count ?? 0) > 0;
  const readyCount = batch?.ready_count ?? 0;

  function toggleChannel(ch: BulkNoticeChannel) {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  }

  function insertPlaceholder(token: string) {
    const el = bodyRef.current;
    if (!el) {
      setBodyPreview((prev) => (prev ? `${prev} ${token}` : token));
      return;
    }
    const start = el.selectionStart ?? bodyPreview.length;
    const end = el.selectionEnd ?? bodyPreview.length;
    const next = bodyPreview.slice(0, start) + token + bodyPreview.slice(end);
    setBodyPreview(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function handleSubmit() {
    if (!batch) return;
    if (readyCount <= 0) {
      toast.error("No READY slices available to dispatch.");
      return;
    }
    if (hasIssues && !allowPartial) {
      toast.error("Check the partial dispatch confirmation box to proceed.");
      return;
    }
    if (channels.length === 0) {
      toast.error("Select at least one dispatch channel.");
      return;
    }
    if (courierSelected && !vendorId) {
      toast.error("Select an active courier vendor for physical dispatch.");
      return;
    }
    if (subjectHeader.trim().length < 3) {
      toast.error("Subject header must be at least 3 characters.");
      return;
    }
    if (bodyPreview.trim().length < 5) {
      toast.error("Message body must be at least 5 characters.");
      return;
    }

    setApiError(null);
    setBtnStatus("loading");

    const payload: BulkNoticeConfirmRequest = {
      channels,
      template_code: templateCode.trim().toUpperCase() || null,
      subject_header: subjectHeader.trim(),
      body_preview: bodyPreview.trim(),
      allow_partial: hasIssues ? allowPartial : false,
      courier: courierSelected
        ? {
            provider_type: "MANUAL_VENDOR",
            vendor_id: vendorId,
            service_mode: serviceMode,
          }
        : null,
    };

    try {
      const res = await confirmMutation.mutateAsync(payload);
      setBtnStatus("success");
      toast.success(
        `Queued ${res.queued_slices} verified notice(s) for Vault promotion & dispatch.`
      );
      setTimeout(() => {
        onConfirmed?.(res);
      }, 240);
    } catch (err) {
      setBtnStatus("idle");
      setApiError(parseApiError(err));
    }
  }

  return (
    <Modal
      open={open}
      onClose={btnStatus === "loading" ? () => {} : onClose}
      variant="drawer"
      title={`Confirm & Dispatch (${batch?.batch_code ?? ""})`}
      subtitle={`Gate 2 promotes ${readyCount} verified PDF slice${
        readyCount === 1 ? "" : "s"
      } into Case Vaults and sends stage ${String(batchStageNo).padStart(
        2,
        "0"
      )} notices.`}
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
            disabled={readyCount <= 0 || (hasIssues && !allowPartial)}
            loadingText="Queueing…"
            successText="Queued"
            onClick={() => void handleSubmit()}
          >
            <Send strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>
              Dispatch {readyCount} {readyCount === 1 ? "notice" : "notices"}
            </span>
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not confirm dispatch"
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        {/* Partial Dispatch Warning Guard */}
        {batch && hasIssues && (
          <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/75 p-4 text-xs text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                strokeWidth={1.5}
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              />
              <div>
                <p className="font-semibold">
                  {batch.issue_count} unresolved slice
                  {batch.issue_count === 1 ? "" : "s"}
                  {batch.not_created_count > 0
                    ? ` (${batch.not_created_count} case${
                        batch.not_created_count === 1 ? "" : "s"
                      } not created)`
                    : ""}
                </p>
                <p className="mt-0.5 text-[11px] text-amber-900/85">
                  Unresolved slices will be skipped automatically. Only the{" "}
                  <strong className="tabular-nums">{batch.ready_count}</strong>{" "}
                  READY slice{batch.ready_count === 1 ? "" : "s"} will be promoted
                  to Vault and dispatched.
                </p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11.5px] font-medium">
              <input
                type="checkbox"
                checked={allowPartial}
                onChange={(e) => setAllowPartial(e.target.checked)}
                className="h-4 w-4 rounded border-amber-400 accent-[#C8922B]"
              />
              <span>
                Proceed with partial dispatch for {batch.ready_count} READY slice
                {batch.ready_count === 1 ? "" : "s"}
              </span>
            </label>
          </div>
        )}

        {/* 4-Medium Channel Toggles */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink">Dispatch mediums</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DIGITAL_CHANNELS.map(({ id, label, icon: Icon }) => {
              const active = channels.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleChannel(id)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border-gold/50 bg-gold-soft text-ink"
                      : "border-border bg-surface text-ink-muted hover:text-ink"
                  )}
                >
                  <Icon strokeWidth={1.5} className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}

            <button
              type="button"
              disabled={!canAssignCourier}
              onClick={() => toggleChannel("COURIER")}
              title={
                canAssignCourier
                  ? "Assign physical hard-copy service"
                  : "Missing courier:dispatch:assign permission"
              }
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors",
                !canAssignCourier
                  ? "cursor-not-allowed border-border bg-canvas text-ink-muted/50"
                  : courierSelected
                    ? "cursor-pointer border-gold/50 bg-gold-soft text-ink"
                    : "cursor-pointer border-border bg-surface text-ink-muted hover:text-ink"
              )}
            >
              <Truck strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Courier</span>
            </button>
          </div>
          <p className="text-[10.5px] text-ink-muted">
            Addresses are routed strictly by type: email →{" "}
            <strong className="text-ink">EMAIL</strong> (PDF attached) and phone
            → <strong className="text-ink">SMS / WhatsApp</strong>.{" "}
            {CHANNEL_META.EMAIL.description}
          </p>
        </div>

        {/* Physical Courier Provider Selector (matches NoticeDispatchDrawer) */}
        {courierSelected && (
          <div className="space-y-3.5 rounded-2xl border border-gold/35 bg-gold-soft/35 p-4">
            <p className="text-xs font-semibold text-ink">
              Physical courier provider
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-gold/60 bg-surface p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">
                    Onboarded Vendor
                  </span>
                  <Badge variant="success" size="sm">
                    Selected
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Each case&apos;s verified PDF slice is auto-bound to its AWB dispatch record.
                </p>
              </div>

              <div
                aria-disabled="true"
                title="Automated API booking & live webhooks coming in next release"
                className="cursor-not-allowed rounded-xl border border-border bg-canvas/80 p-3 opacity-70"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-muted">
                    Shiprocket
                  </span>
                  <Badge variant="gold" size="sm">
                    Coming Soon
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Automated API booking &amp; live webhooks coming in next release.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  Select active vendor *
                </label>
                <select
                  value={vendorId}
                  disabled={loadingVendors}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-xs text-ink outline-none focus:border-gold"
                >
                  <option value="">
                    {loadingVendors ? "Loading vendors…" : "Choose a vendor…"}
                  </option>
                  {activeVendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vendor_code} — {v.brand_name || v.legal_entity_name} (
                      {VENDOR_CATEGORY_LABELS[v.category] ?? v.category})
                    </option>
                  ))}
                </select>
                {!loadingVendors && activeVendors.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    No active vendors yet. Activate a vendor under Courier Vendors first.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  Service mode
                </label>
                <select
                  value={serviceMode}
                  onChange={(e) =>
                    setServiceMode(e.target.value as BulkCourierServiceMode)
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-xs text-ink outline-none focus:border-gold"
                >
                  {COURIER_SERVICE_MODE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Template & Content */}
        <Input
          label="Template code"
          value={templateCode}
          onChange={(e) => {
            setTemplateEdited(true);
            setTemplateCode(e.target.value.toUpperCase());
          }}
          placeholder="SEC_21_INVOCATION"
        />

        <Input
          label="Subject header"
          required
          value={subjectHeader}
          onChange={(e) => setSubjectHeader(e.target.value)}
        />

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-ink">
              Notice message body *
            </label>
            <div className="flex flex-wrap items-center gap-1">
              {TEMPLATE_PLACEHOLDERS.map((p) => (
                <button
                  key={p.token}
                  type="button"
                  title={`Example: ${p.example}`}
                  onClick={() => insertPlaceholder(p.token)}
                  className="rounded-md border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:bg-gold-soft/50 hover:text-ink cursor-pointer"
                >
                  +{p.token}
                </button>
              ))}
            </div>
          </div>
          <textarea
            ref={bodyRef}
            rows={5}
            value={bodyPreview}
            onChange={(e) => setBodyPreview(e.target.value)}
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
          />
          <p className="text-[10.5px] text-ink-muted">
            Click a chip above to insert personalized tokens per case. Master PDF
            is purged after dispatch completes while individual slices stay locked
            in each Case Vault.
          </p>
        </div>
      </div>
    </Modal>
  );
}