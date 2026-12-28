"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Mail,
  MessageSquare,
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
import { useVendorsList, vendorKeys } from "@/hooks/useVendors";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { vendorsApi } from "@/lib/api/vendors";
import { cn } from "@/lib/utils";
import {
  COURIER_SERVICE_MODE_OPTIONS,
  VENDOR_CATEGORY_LABELS,
} from "@/lib/vendors";
import { useAuthStore } from "@/stores/authStore";
import type {
  CourierServiceMode,
  NoticeChannel,
  NoticeCreateRequest,
  NoticeResponse,
} from "@/types/vendors";

export interface VaultDocOption {
  id: string;
  original_filename: string;
  doc_type: string;
  stage_no: number;
}

export interface NoticeDispatchDrawerProps {
  open: boolean;
  caseId: string;
  caseNo?: string | null;
  stageNo?: number;
  defaultRecipients?: string[];
  defaultRecipientName?: string | null;
  defaultRecipientPhone?: string | null;
  vaultDocuments?: VaultDocOption[];
  onClose: () => void;
  onDispatched?: (notice: NoticeResponse) => void;
}

const DIGITAL_CHANNELS: Array<{
  id: Exclude<NoticeChannel, "COURIER">;
  label: string;
  icon: typeof Mail;
}> = [
  { id: "EMAIL", label: "Email", icon: Mail },
  { id: "WHATSAPP", label: "WhatsApp", icon: MessageSquare },
  { id: "SMS", label: "SMS", icon: Smartphone },
];

export function NoticeDispatchDrawer({
  open,
  caseId,
  caseNo,
  stageNo = 2,
  defaultRecipients = [],
  defaultRecipientName = "",
  defaultRecipientPhone = "",
  vaultDocuments = [],
  onClose,
  onDispatched,
}: NoticeDispatchDrawerProps) {
  const qc = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAssignCourier = hasPermission("courier:dispatch:assign");

  const { data: vendorsData, isLoading: loadingVendors } = useVendorsList(
    { status: "ACTIVE", limit: 100 },
    open && canAssignCourier
  );
  const activeVendors = useMemo(() => vendorsData?.items ?? [], [vendorsData]);

  const [channels, setChannels] = useState<NoticeChannel[]>([
    "EMAIL",
    "WHATSAPP",
    "SMS",
    "COURIER",
  ]);
  const [templateCode, setTemplateCode] = useState("SEC_21_NOTICE");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [recipientsText, setRecipientsText] = useState("");

  // Shared Vault PDF & Courier config
  const [vendorId, setVendorId] = useState("");
  const [serviceMode, setServiceMode] = useState<CourierServiceMode>("PRIVATE");
  const [noticeDocId, setNoticeDocId] = useState("");
  const [showOverride, setShowOverride] = useState(false);
  const [recipName, setRecipName] = useState("");
  const [recipPhone, setRecipPhone] = useState("");
  const [recipLine1, setRecipLine1] = useState("");
  const [recipCity, setRecipCity] = useState("");
  const [recipState, setRecipState] = useState("");
  const [recipPin, setRecipPin] = useState("");

  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (!open) return;
    setApiError(null);
    setBtnStatus("idle");
    const defaultCh: NoticeChannel[] = ["EMAIL", "WHATSAPP", "SMS"];
    if (stageNo === 2 && canAssignCourier) defaultCh.push("COURIER");
    setChannels(defaultCh);

    const ref = caseNo ? `[${caseNo}] ` : "";
    if (stageNo === 2) {
      setTemplateCode("SEC_21_NOTICE");
      setSubject(`${ref}Section 21 Notice of Invocation of Arbitration`);
      setBody(
        "Please find attached the formal Notice of Invocation of Arbitration issued under Section 21 of the Arbitration and Conciliation Act, 1996. A physical copy is also being dispatched to your registered address where applicable."
      );
    } else {
      setTemplateCode(`STAGE_${String(stageNo).padStart(2, "0")}_NOTICE`);
      setSubject(`${ref}Arbitration Proceeding Notice — Stage ${String(stageNo).padStart(2, "0")}`);
      setBody(
        "An official update/notice has been issued in your ongoing arbitration proceeding. Please review the Case Portal for complete details."
      );
    }

    setRecipientsText(defaultRecipients.filter(Boolean).join(", "));
    setVendorId("");
    setServiceMode("PRIVATE");
    const defaultDoc =
      vaultDocuments.find((d) => d.stage_no === stageNo) ?? vaultDocuments[0];
    setNoticeDocId(defaultDoc?.id ?? "");
    setShowOverride(false);
    setRecipName(defaultRecipientName ?? "");
    setRecipPhone(defaultRecipientPhone ?? "");
    setRecipLine1("");
    setRecipCity("");
    setRecipState("");
    setRecipPin("");
  }, [
    open,
    stageNo,
    caseNo,
    canAssignCourier,
    defaultRecipients,
    defaultRecipientName,
    defaultRecipientPhone,
    vaultDocuments,
  ]);

  const courierSelected = channels.includes("COURIER");
  const digitalSelected = channels.some((c) => c !== "COURIER");

  function toggleChannel(ch: NoticeChannel) {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  }

  async function handleSubmit() {
    if (channels.length === 0) {
      toast.error("Select at least one dispatch channel.");
      return;
    }
    const recipients = recipientsText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (digitalSelected && recipients.length === 0) {
      toast.error("Enter at least one email or phone number for digital channels.");
      return;
    }
    if (courierSelected && !vendorId) {
      toast.error("Select an active courier vendor for physical dispatch.");
      return;
    }

    setApiError(null);
    setBtnStatus("loading");

    const payload: NoticeCreateRequest = {
      stage_no: stageNo,
      template_code: templateCode.trim().toUpperCase(),
      subject_header: subject.trim(),
      body_preview: body.trim(),
      channels,
      recipients,
      vault_document_id: noticeDocId || null,
    };

    if (courierSelected) {
      const hasAddr = recipLine1.trim() || recipCity.trim() || recipState.trim() || recipPin.trim();
      payload.courier = {
        provider_type: "MANUAL_VENDOR",
        vendor_id: vendorId,
        service_mode: serviceMode,
        notice_doc_id: noticeDocId || null,
        recipient_name: recipName.trim() || null,
        recipient_phone: recipPhone.trim() || null,
        recipient_address: hasAddr
          ? {
              line1: recipLine1.trim() || null,
              city: recipCity.trim() || null,
              state: recipState.trim() || null,
              pincode: recipPin.trim() || null,
            }
          : null,
      };
    }

    try {
      const res = await vendorsApi.sendCaseNotice(caseId, payload);
      void qc.invalidateQueries({ queryKey: vendorKeys.caseNotices(caseId) });
      void qc.invalidateQueries({ queryKey: vendorKeys.caseDispatches(caseId) });
      setBtnStatus("success");
      toast.success(
        courierSelected
          ? "Notice dispatched and assigned to courier vendor."
          : "Notice queued for digital dispatch."
      );
      onDispatched?.(res);
      setTimeout(onClose, 240);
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
      title={`Dispatch Stage ${String(stageNo).padStart(2, "0")} Notice`}
      subtitle={
        stageNo === 2
          ? "Send the Section 21 Invocation Notice across digital mediums and physical courier."
          : "Send an official notice across selected borrower communication channels."
      }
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
            loadingText="Dispatching…"
            successText="Dispatched"
            onClick={() => void handleSubmit()}
          >
            Dispatch notice
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not dispatch notice"
            message={apiError.message}
          />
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
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors",
                !canAssignCourier
                  ? "cursor-not-allowed border-border bg-canvas text-ink-muted/50"
                  : courierSelected
                  ? "cursor-pointer border-gold/50 bg-gold-soft text-ink"
                  : "cursor-pointer border-border bg-surface text-ink-muted hover:text-ink"
              )}
              title={
                canAssignCourier
                  ? "Assign physical hard-copy service"
                  : "Missing courier:dispatch:assign permission"
              }
            >
              <Truck strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Courier</span>
            </button>
          </div>
        </div>

        {/* Vault Notice PDF Attachment (shared across Email, SMS/WA & Courier) */}
        {vaultDocuments.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Attach Vault Notice PDF (Email attachment, SMS/WA link &amp; Courier copy)
            </label>
            <select
              value={noticeDocId}
              onChange={(e) => setNoticeDocId(e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-xs text-ink outline-none focus:border-gold"
            >
              <option value="">None (message text only)</option>
              {vaultDocuments.map((d) => (
                <option key={d.id} value={d.id}>
                  [Stage {String(d.stage_no).padStart(2, "0")}] {d.doc_type} —{" "}
                  {d.original_filename}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[10.5px] text-ink-muted">
              Emails attach PDFs up to 15 MB directly and fall back to a time-limited signed link above 15 MB.
            </p>
          </div>
        )}

        {/* Physical Courier Provider Selector */}
        {courierSelected && (
          <div className="space-y-3.5 rounded-2xl border border-gold/35 bg-gold-soft/35 p-4">
            <p className="text-xs font-semibold text-ink">Physical courier provider</p>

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
                  Assign directly to an active vendor portal with Case ID ↔ AWB binding.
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
                  Automated API booking & live webhooks coming in next release.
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
                    setServiceMode(e.target.value as CourierServiceMode)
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

            <button
              type="button"
              onClick={() => setShowOverride((v) => !v)}
              className="text-[11px] font-medium text-gold-hover underline underline-offset-4 cursor-pointer"
            >
              {showOverride
                ? "Hide recipient address override"
                : "Override borrower name / postal address (optional)"}
            </button>

            {showOverride && (
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <Input
                  label="Recipient name"
                  value={recipName}
                  onChange={(e) => setRecipName(e.target.value)}
                />
                <Input
                  label="Recipient phone"
                  value={recipPhone}
                  onChange={(e) => setRecipPhone(e.target.value)}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Address line 1"
                    value={recipLine1}
                    onChange={(e) => setRecipLine1(e.target.value)}
                  />
                </div>
                <Input
                  label="City"
                  value={recipCity}
                  onChange={(e) => setRecipCity(e.target.value)}
                />
                <Input
                  label="State"
                  value={recipState}
                  onChange={(e) => setRecipState(e.target.value)}
                />
                <Input
                  label="PIN code"
                  value={recipPin}
                  onChange={(e) => setRecipPin(e.target.value)}
                />
              </div>
            )}
          </div>
        )}

        {/* Digital Recipients & Content */}
        {digitalSelected && (
          <Input
            label="Digital recipients (emails / mobile numbers, comma-separated)"
            required
            placeholder="borrower@example.com, +919876543210"
            value={recipientsText}
            onChange={(e) => setRecipientsText(e.target.value)}
          />
        )}

        <Input
          label="Subject header"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink">
            Notice message preview *
          </label>
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
          />
        </div>
      </div>
    </Modal>
  );
}