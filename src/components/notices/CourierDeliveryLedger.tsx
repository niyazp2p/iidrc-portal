"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  FileText,
  Mail,
  MessageSquare,
  Send,
  Smartphone,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton, type BadgeVariant } from "@/components/ui";
import { useCaseCourierDispatches, useCaseNotices } from "@/hooks/useVendors";
import { parseApiError } from "@/lib/api/errors";
import { vendorsApi } from "@/lib/api/vendors";
import { DISPATCH_STATUS_META } from "@/lib/vendors";
import type {
  CourierDispatchDetailResponse,
  NoticeChannel,
  NoticeDeliveryStatus,
} from "@/types/vendors";

export interface CourierDeliveryLedgerProps {
  caseId: string;
  stageNo?: number;
  onViewVaultDoc?: (docId: string) => void;
  onOpenDispatch?: () => void;
}

const DELIVERY_BADGE: Record<NoticeDeliveryStatus, BadgeVariant> = {
  QUEUED: "neutral",
  SENT: "info",
  DEMO_DELIVERED: "success",
  DELIVERED: "success",
  OPENED: "gold",
  FAILED: "danger",
};

const CHANNEL_META: Record<NoticeChannel, { label: string; icon: typeof Mail }> = {
  EMAIL: { label: "Email", icon: Mail },
  WHATSAPP: { label: "WhatsApp", icon: MessageSquare },
  SMS: { label: "SMS", icon: Smartphone },
  COURIER: { label: "Courier", icon: Truck },
};

function formatIST(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function CourierDeliveryLedger({
  caseId,
  stageNo,
  onViewVaultDoc,
  onOpenDispatch,
}: CourierDeliveryLedgerProps) {
  const {
    data: notices = [],
    isLoading: loadingNotices,
    error: noticesError,
  } = useCaseNotices(caseId);
  const { data: dispatches = [] } = useCaseCourierDispatches(caseId);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const dispatchByNotice = new Map<string, CourierDispatchDetailResponse>();
  for (const d of dispatches) dispatchByNotice.set(d.notice_id, d);

  const filtered =
    stageNo != null ? notices.filter((n) => n.stage_no === stageNo) : notices;

  async function handleExportCsv(dispatchId: string, refNo: string) {
    setDownloadingId(dispatchId);
    try {
      const blob = await vendorsApi.downloadTrackingLogCsv(dispatchId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tracking_log_${refNo}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setDownloadingId(null);
    }
  }

  if (loadingNotices) {
    return <Skeleton className="h-28 w-full rounded-2xl" />;
  }

  if (noticesError) {
    return (
      <AlertBanner
        variant="error"
        title="Could not load notice delivery ledger"
        message={noticesError instanceof Error ? noticesError.message : "Please try again."}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
            {stageNo != null
              ? `Stage ${String(stageNo).padStart(2, "0")} Delivery Ledger`
              : "4-Medium Delivery Ledger"}
          </h3>
        </div>
        {onOpenDispatch && (
          <Button size="sm" onClick={onOpenDispatch}>
            <Send strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>Dispatch notice</span>
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-canvas/50 px-4 py-8 text-center text-xs text-ink-muted">
          No notices dispatched yet for this {stageNo != null ? "stage" : "case"}.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const disp = dispatchByNotice.get(n.id);
            const isExpanded = expandedId === n.id;

            return (
              <div
                key={n.id}
                className="overflow-hidden rounded-xl border border-border bg-surface text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/80 bg-canvas/40 px-4 py-3">
                  <div>
                    <p className="font-semibold text-ink">{n.subject_header}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {n.template_code} · Sent {formatIST(n.created_at)} IST
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {n.vault_document_id && onViewVaultDoc && (
                      <button
                        type="button"
                        onClick={() => onViewVaultDoc(n.vault_document_id!)}
                        className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold-soft/55 px-2.5 py-0.5 text-[10.5px] font-semibold text-ink transition-colors hover:bg-gold-soft cursor-pointer"
                      >
                        <FileText strokeWidth={1.5} className="h-3 w-3 text-gold-hover" />
                        <span>View Notice PDF</span>
                      </button>
                    )}
                    <Badge variant="neutral" size="sm">
                      Stage {String(n.stage_no).padStart(2, "0")}
                    </Badge>
                  </div>
                </div>

                {/* 4-Column Status Strip */}
                <div className="grid grid-cols-2 divide-x divide-y divide-border/70 sm:grid-cols-4 sm:divide-y-0">
                  {(["EMAIL", "WHATSAPP", "SMS", "COURIER"] as NoticeChannel[]).map(
                    (ch) => {
                      const { label, icon: Icon } = CHANNEL_META[ch];
                      const rows = n.deliveries.filter((d) => d.channel === ch);
                      const latest = rows[0];
                      return (
                        <div key={ch} className="space-y-1 p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                            <Icon strokeWidth={1.5} className="h-3.5 w-3.5" />
                            <span>{label}</span>
                          </div>
                          {latest ? (
                            <>
                              <Badge
                                variant={DELIVERY_BADGE[latest.status] ?? "neutral"}
                                size="sm"
                              >
                                {ch === "COURIER" && disp
                                  ? DISPATCH_STATUS_META[disp.status]?.label ?? disp.status
                                  : latest.status.replace("_", " ")}
                              </Badge>
                              {latest.status === "FAILED" && latest.error_message ? (
                                <p
                                  title={latest.error_message}
                                  className="truncate text-[10.5px] text-red-700"
                                >
                                  {latest.error_message}
                                </p>
                              ) : (
                                <p className="truncate text-[10.5px] text-ink-muted">
                                  {ch === "COURIER" && disp?.awb_number
                                    ? `AWB: ${disp.awb_number}`
                                    : latest.delivered_at
                                    ? formatIST(latest.delivered_at)
                                    : latest.recipient_address}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-[11px] text-ink-muted/60">Not sent</p>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>

                {/* Physical Courier Bar & Expandable Timeline */}
                {disp && (
                  <div className="border-t border-border/80 bg-canvas/30 px-4 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                        <span className="font-mono font-semibold text-ink">
                          {disp.vendor_code ?? "VENDOR"}
                        </span>
                        <span>· {disp.service_mode}</span>
                        <span>· Ref: {disp.reference_number}</span>
                        {disp.ndr_reason_code && (
                          <Badge variant="warning" size="sm">
                            NDR: {disp.ndr_reason_code}
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {disp.pod_vault_doc_id && onViewVaultDoc && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => onViewVaultDoc(disp.pod_vault_doc_id!)}
                          >
                            <FileCheck2 strokeWidth={1.5} className="h-3.5 w-3.5" />
                            <span>View POD</span>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={downloadingId === disp.id}
                          onClick={() =>
                            void handleExportCsv(disp.id, disp.reference_number)
                          }
                        >
                          <Download strokeWidth={1.5} className="h-3.5 w-3.5" />
                          <span>
                            {downloadingId === disp.id ? "Exporting…" : "Log CSV"}
                          </span>
                        </Button>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : n.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink hover:border-gold/50 cursor-pointer"
                        >
                          <span>
                            Timeline ({disp.tracking_events.length})
                          </span>
                          {isExpanded ? (
                            <ChevronUp strokeWidth={1.5} className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown strokeWidth={1.5} className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <ol className="mt-3 space-y-2 border-l border-border pl-3.5">
                        {disp.tracking_events.map((ev) => (
                          <li key={ev.id} className="relative text-[11px]">
                            <span className="absolute -left-[19px] top-1 h-2 w-2 rounded-full bg-gold" />
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-ink">
                                {ev.status.replace(/_/g, " ")}
                              </span>
                              <span className="tabular-nums text-ink-muted">
                                {formatIST(ev.occurred_at)} IST
                              </span>
                              {ev.location && (
                                <span className="text-ink-muted">· {ev.location}</span>
                              )}
                            </div>
                            {ev.remarks && (
                              <p className="mt-0.5 text-ink-muted">{ev.remarks}</p>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}