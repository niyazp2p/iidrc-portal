"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileCheck2,
  FileDown,
  Lock,
  Search,
  Truck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { BulkTrackingCsvModal } from "@/components/vendors/BulkTrackingCsvModal";
import { UpdateTrackingModal } from "@/components/vendors/UpdateTrackingModal";
import { UploadPodModal } from "@/components/vendors/UploadPodModal";
import { useVendorDispatches } from "@/hooks/useVendorPortal";
import { parseApiError } from "@/lib/api/errors";
import { vendorPortalApi } from "@/lib/api/vendorPortal";
import { cn } from "@/lib/utils";
import { DISPATCH_STATUS_META } from "@/lib/vendors";
import { useAuthStore } from "@/stores/authStore";
import type { CourierDispatchItem, CourierDispatchStatus } from "@/types/vendors";

const PAGE_SIZE = 25;

const STATUS_TABS: Array<{ id: CourierDispatchStatus | "ALL"; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "ASSIGNED", label: "Assigned" },
  { id: "MANIFESTED", label: "Manifested" },
  { id: "IN_TRANSIT", label: "In transit" },
  { id: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { id: "DELIVERED", label: "Delivered" },
  { id: "REFUSED", label: "Refused" },
  { id: "DOOR_LOCKED", label: "Door locked" },
  { id: "RTO_INITIATED", label: "RTO" },
];

function formatAddressBrief(addr: Record<string, unknown>, purged: boolean): string {
  if (purged) return "Address purged (retention expired)";
  const parts = [addr.city, addr.state, addr.pincode]
    .map((v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : ""))
    .filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  if (typeof addr.line1 === "string" && addr.line1.trim()) return addr.line1.trim();
  return "—";
}

export function VendorPortalClient() {
  const user = useAuthStore((s) => s.user);
  const hasPermission = useAuthStore((s) => s.hasPermission);

  const canUpdate = hasPermission("courier:dispatches:update:own");
  const canUploadPod = hasPermission("courier:pod:upload:own");
  const canDownloadPdf = hasPermission("courier:notice:download:own");

  const [statusTab, setStatusTab] = useState<CourierDispatchStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const [exportingManifest, setExportingManifest] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const [trackingTarget, setTrackingTarget] = useState<CourierDispatchItem | null>(null);
  const [podTarget, setPodTarget] = useState<CourierDispatchItem | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const { data, isLoading, isFetching, error, refetch } = useVendorDispatches({
    status: statusTab === "ALL" ? undefined : statusTab,
    search: search.trim() || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function handleExportManifest() {
    setExportingManifest(true);
    try {
      const blob = await vendorPortalApi.downloadManifestCsv(
        statusTab === "ALL" ? undefined : statusTab
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `iidrc_manifest_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Manifest CSV downloaded.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setExportingManifest(false);
    }
  }

  async function handleDownloadPdf(dispatch: CourierDispatchItem) {
    setDownloadingPdfId(dispatch.id);
    try {
      const res = await vendorPortalApi.getNoticePdfDownload(dispatch.id);
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      const apiErr = parseApiError(err);
      if (apiErr.status === 410) {
        toast.error("Data retention window expired. Notice PDF is no longer accessible.");
      } else {
        toast.error(apiErr.message);
      }
    } finally {
      setDownloadingPdfId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
              Assigned Dispatches
            </h1>
            {user?.vendor_code && (
              <Badge variant="gold" size="sm">
                <span className="font-mono">{user.vendor_code}</span>
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            {user?.vendor_name ? `${user.vendor_name} · ` : ""}
            Download manifests, update AWB tracking milestones, and upload signed PODs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={exportingManifest}
            onClick={() => void handleExportManifest()}
          >
            <Download strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>{exportingManifest ? "Exporting…" : "Manifest CSV"}</span>
          </Button>
          {canUpdate && (
            <Button size="sm" onClick={() => setBulkOpen(true)}>
              <Upload strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Bulk update (CSV)</span>
            </Button>
          )}
        </div>
      </section>

      {/* Main Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
            {STATUS_TABS.map((t) => {
              const active = statusTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(t.id);
                    setPage(0);
                  }}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border border-gold/35 bg-gold-soft text-ink"
                      : "text-ink-muted hover:text-ink"
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-64">
            <Search
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Ref, AWB, Loan ID, or name"
              className="h-9 w-full rounded-full border border-border bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted/60 outline-none focus:border-gold focus:bg-surface"
            />
          </div>
        </div>

        {error && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load dispatches"
              message={error instanceof Error ? error.message : "Please try again."}
              action={
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="font-medium underline decoration-gold underline-offset-4 cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-ink-muted">
              <Truck strokeWidth={1.5} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-ink">
              No assigned dispatches found
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              New legal notices assigned to your organization will appear here automatically.
            </p>
          </div>
        ) : (
          <>
            <div
              className={cn(
                "overflow-x-auto transition-opacity",
                isFetching && "opacity-75"
              )}
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-4 py-3">Case Ref / Loan</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Mode &amp; AWB</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {items.map((d) => {
                    const meta = DISPATCH_STATUS_META[d.status];
                    return (
                      <tr key={d.id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-mono text-[11.5px] font-semibold text-ink">
                            {d.reference_number}
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            {d.loan_id_snapshot ? `Loan: ${d.loan_id_snapshot} · ` : ""}
                            Stage {String(d.stage_no).padStart(2, "0")}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="font-medium text-ink">
                            {d.recipient_name_snapshot}
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            {formatAddressBrief(
                              d.recipient_address_snapshot,
                              d.is_data_purged
                            )}
                          </p>
                          {!d.is_data_purged && d.recipient_phone_snapshot && (
                            <p className="mt-0.5 tabular-nums text-[10.5px] text-ink-muted">
                              {d.recipient_phone_snapshot}
                            </p>
                          )}
                          {d.is_data_purged && (
                            <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-700">
                              <Lock strokeWidth={1.5} className="h-3 w-3" />
                              DPDP purged
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <Badge variant="neutral" size="sm">
                            {d.service_mode}
                          </Badge>
                          <p className="mt-1 font-mono text-[11px] text-ink-muted">
                            {d.awb_number ?? "No AWB yet"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={meta?.variant ?? "neutral"} size="sm" dot>
                              {meta?.label ?? d.status}
                            </Badge>
                            {d.ndr_reason_code && (
                              <span className="text-[10px] font-medium text-amber-800">
                                NDR: {d.ndr_reason_code}
                              </span>
                            )}
                            {d.attempt_count > 0 && (
                              <span className="text-[10px] tabular-nums text-ink-muted">
                                {d.attempt_count} attempt{d.attempt_count === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {canDownloadPdf && d.has_notice_pdf && !d.is_data_purged && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={downloadingPdfId === d.id}
                                onClick={() => void handleDownloadPdf(d)}
                                title="Download bound notice PDF"
                              >
                                <FileDown strokeWidth={1.5} className="h-3.5 w-3.5" />
                                <span>
                                  {downloadingPdfId === d.id ? "Opening…" : "PDF"}
                                </span>
                              </Button>
                            )}

                            {canUpdate && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setTrackingTarget(d)}
                              >
                                Update
                              </Button>
                            )}

                            {d.pod_vault_doc_id ? (
                              <Badge variant="success" size="sm">
                                <FileCheck2 strokeWidth={1.5} className="h-3 w-3" />
                                <span>POD Vaulted</span>
                              </Badge>
                            ) : (
                              canUploadPod && (
                                <Button
                                  size="sm"
                                  onClick={() => setPodTarget(d)}
                                >
                                  Upload POD
                                </Button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/50 px-4 py-3 text-xs text-ink-muted sm:px-5">
              <span className="tabular-nums">
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:border-gold/50 disabled:opacity-45 cursor-pointer"
                >
                  <ChevronLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-2 tabular-nums">
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:border-gold/50 disabled:opacity-45 cursor-pointer"
                >
                  Next
                  <ChevronRight strokeWidth={1.5} className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <UpdateTrackingModal
        open={trackingTarget !== null}
        dispatch={trackingTarget}
        onClose={() => setTrackingTarget(null)}
      />

      <UploadPodModal
        open={podTarget !== null}
        dispatch={podTarget}
        onClose={() => setPodTarget(null)}
      />

      <BulkTrackingCsvModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
      />
    </div>
  );
}