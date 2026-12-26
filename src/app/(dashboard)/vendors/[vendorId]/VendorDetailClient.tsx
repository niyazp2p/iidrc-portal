"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileCheck2,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Checkbox,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { ProvisionVendorUserModal } from "@/components/vendors/ProvisionVendorUserModal";
import { VendorOnboardingDrawer } from "@/components/vendors/VendorOnboaridngDrawer";
import { useInvalidateVendors, useVendorDetail } from "@/hooks/useVendors";
import { parseApiError } from "@/lib/api/errors";
import { vendorsApi } from "@/lib/api/vendors";
import { cn } from "@/lib/utils";
import {
  MANDATORY_VENDOR_DOC_TYPES,
  VENDOR_CATEGORY_LABELS,
  VENDOR_DOC_TYPE_LABELS,
  VENDOR_STATUS_META,
} from "@/lib/vendors";
import { useAuthStore } from "@/stores/authStore";
import type { VendorDocumentType, VendorStatus } from "@/types/vendors";

type DetailTab = "overview" | "documents" | "users";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatDateIST(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function VendorDetailClient({ vendorId }: { vendorId: string }) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canManage = hasPermission("vendors:manage");
  const invalidate = useInvalidateVendors();

  const { data: vendor, isLoading, error, refetch } = useVendorDetail(vendorId);

  const [tab, setTab] = useState<DetailTab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);

  const [statusModal, setStatusModal] = useState<VendorStatus | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [statusBtn, setStatusBtn] = useState<ButtonStatus>("idle");
  const [savingCheck, setSavingCheck] = useState<string | null>(null);

  const [uploadingType, setUploadingType] = useState<VendorDocumentType | null>(null);
  const [pendingDocType, setPendingDocType] = useState<VendorDocumentType | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !vendor) {
    return (
      <div className="space-y-4">
        <Link
          href="/vendors"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          Back to Courier Vendors
        </Link>
        <AlertBanner
          variant="error"
          title="Could not load vendor"
          message={error instanceof Error ? error.message : "Vendor not found."}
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
    );
  }

  const meta = VENDOR_STATUS_META[vendor.status];
  const canActivate = vendor.missing_activation_requirements.length === 0;
  const docTypesToShow: VendorDocumentType[] = [
    ...MANDATORY_VENDOR_DOC_TYPES,
    "ISO_SOC_CERT",
  ];

  async function toggleComplianceFlag(
    field:
      | "verified_evidentiary_validity"
      | "verified_case_id_binding"
      | "verified_nda_data_purge"
      | "declaration_accepted",
    nextVal: boolean
  ) {
    if (!canManage) return;
    setSavingCheck(field);
    try {
      await vendorsApi.update(vendor!.id, { [field]: nextVal });
      invalidate(vendor!.id);
      toast.success("Verification status updated.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setSavingCheck(null);
    }
  }

  async function handleStatusChange(target: VendorStatus, reason?: string) {
    setStatusBtn("loading");
    try {
      const res = await vendorsApi.updateStatus(vendor!.id, {
        status: target,
        reason: reason?.trim() || null,
      });
      invalidate(vendor!.id);
      setStatusBtn("success");
      const extra =
        res.sessions_revoked > 0
          ? ` (${res.sessions_revoked} active session${res.sessions_revoked === 1 ? "" : "s"} revoked)`
          : "";
      toast.success(`${res.message}${extra}`);
      setStatusModal(null);
      setStatusReason("");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setStatusBtn("idle");
    }
  }

  function triggerUpload(docType: VendorDocumentType) {
    setPendingDocType(docType);
    fileInputRef.current?.click();
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !pendingDocType) return;

    setUploadingType(pendingDocType);
    try {
      await vendorsApi.uploadDocument(vendor!.id, pendingDocType, file);
      invalidate(vendor!.id);
      toast.success(`${VENDOR_DOC_TYPE_LABELS[pendingDocType]} uploaded.`);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setUploadingType(null);
      setPendingDocType(null);
    }
  }

  async function handleDownloadDoc(docId: string) {
    try {
      const res = await vendorsApi.getDocumentDownload(vendor!.id, docId);
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  }

  async function handleVerifyDoc(docId: string) {
    try {
      await vendorsApi.verifyDocument(vendor!.id, docId);
      invalidate(vendor!.id);
      toast.success("Document marked as verified.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  }

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.docx"
        className="hidden"
        onChange={(e) => void handleFileSelected(e)}
      />

      {/* Header */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-ink">
              {vendor.vendor_code}
            </span>
            <Badge variant={meta.variant} size="sm" dot>
              {meta.label}
            </Badge>
            <Badge variant="neutral" size="sm">
              {VENDOR_CATEGORY_LABELS[vendor.category] ?? vendor.category}
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
            {vendor.legal_entity_name}
          </h1>
          <p className="text-xs text-ink-muted">
            {vendor.brand_name ? `${vendor.brand_name} · ` : ""}
            {vendor.constitution} · {vendor.data_retention_days}-day DPDP purge ·{" "}
            {vendor.active_dispatch_count} active dispatch
            {vendor.active_dispatch_count === 1 ? "" : "es"}
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Edit details</span>
            </Button>

            {vendor.status !== "ACTIVE" && (
              <Button
                size="sm"
                disabled={!canActivate}
                status={statusBtn}
                onClick={() => void handleStatusChange("ACTIVE")}
                title={
                  canActivate
                    ? "Activate vendor for Stage 02 dispatch"
                    : "Complete all 3 Go-Live checks and mandatory documents first"
                }
              >
                <ShieldCheck strokeWidth={1.6} className="h-3.5 w-3.5" />
                <span>Activate vendor</span>
              </Button>
            )}

            {vendor.status === "ACTIVE" && (
              <Button
                variant="secondary"
                size="sm"
                className="border-red-200 text-red-700 hover:bg-red-50"
                onClick={() => setStatusModal("SUSPENDED")}
              >
                <ShieldAlert strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Suspend</span>
              </Button>
            )}

            {vendor.status === "PENDING_REVIEW" && (
              <Button
                variant="secondary"
                size="sm"
                className="border-red-200 text-red-700 hover:bg-red-50"
                onClick={() => setStatusModal("REJECTED")}
              >
                <span>Reject</span>
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Go-Live Verification Gate */}
      {vendor.status !== "ACTIVE" && (
        <section className="rounded-2xl border border-gold/35 bg-gold-soft/45 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Pre-Go-Live Verification Gate
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                All 3 critical checks, Section 8 declaration, and 7 mandatory KYC documents must be complete before activating this vendor.
              </p>
            </div>
            <Badge variant={canActivate ? "success" : "warning"} size="sm">
              {canActivate ? "Ready to activate" : `${vendor.missing_activation_requirements.length} pending`}
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <Checkbox
              checked={vendor.verified_evidentiary_validity}
              disabled={!canManage || savingCheck === "verified_evidentiary_validity"}
              onChange={(e) =>
                void toggleComplianceFlag("verified_evidentiary_validity", e.target.checked)
              }
              label="1. Evidentiary validity verified"
              description="POD captures signature, relationship, GPS, timestamp, photo on NDR — or India Post Speed Post/RPAD."
            />
            <Checkbox
              checked={vendor.verified_case_id_binding}
              disabled={!canManage || savingCheck === "verified_case_id_binding"}
              onChange={(e) =>
                void toggleComplianceFlag("verified_case_id_binding", e.target.checked)
              }
              label="2. Case ID ↔ AWB binding verified"
              description="Vendor accepts ODR Case ID as reference_number on manifests and returned PODs."
            />
            <Checkbox
              checked={vendor.verified_nda_data_purge}
              disabled={!canManage || savingCheck === "verified_nda_data_purge"}
              onChange={(e) =>
                void toggleComplianceFlag("verified_nda_data_purge", e.target.checked)
              }
              label="3. Strict NDA & data purge verified"
              description={`SLA binds vendor to purge notice PDFs within ${vendor.data_retention_days} days post-delivery.`}
            />
            <Checkbox
              checked={vendor.declaration_accepted}
              disabled={!canManage || savingCheck === "declaration_accepted"}
              onChange={(e) =>
                void toggleComplianceFlag("declaration_accepted", e.target.checked)
              }
              label="4. Section 8 declaration accepted"
              description="Confidentiality & non-disclosure sign-off completed by authorized signatory."
            />
          </div>

          {!canActivate && (
            <div className="mt-4 rounded-xl border border-gold/30 bg-surface/80 p-3 text-xs text-ink-muted">
              <p className="font-semibold text-ink">Remaining requirements:</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {vendor.missing_activation_requirements.map((req, i) => (
                  <li key={i}>{req}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-border pb-2">
        {(
          [
            { id: "overview", label: "Overview" },
            { id: "documents", label: `KYC Documents (${vendor.documents.length})` },
            { id: "users", label: `Portal Users (${vendor.users.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              tab === t.id
                ? "border border-gold/40 bg-gold-soft text-ink"
                : "text-ink-muted hover:text-ink"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-xs">
            <h3 className="text-sm font-semibold text-ink">Entity & Contacts</h3>
            <dl className="grid grid-cols-2 gap-y-2.5">
              <dt className="text-ink-muted">Registered Address</dt>
              <dd className="text-ink">
                {[
                  vendor.registered_address?.line1,
                  vendor.registered_address?.city,
                  vendor.registered_address?.state,
                  vendor.registered_address?.pincode,
                ]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </dd>
              <dt className="text-ink-muted">Account Manager</dt>
              <dd className="text-ink">
                {vendor.account_manager?.name || "—"}
                {vendor.account_manager?.designation
                  ? ` (${vendor.account_manager.designation})`
                  : ""}
              </dd>
              <dt className="text-ink-muted">Escalation Contact</dt>
              <dd className="text-ink">
                {[vendor.escalation_contact?.phone, vendor.escalation_contact?.email]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
              <dt className="text-ink-muted">DPO / InfoSec</dt>
              <dd className="text-ink">{vendor.dpo_contact?.email || "—"}</dd>
              <dt className="text-ink-muted">Next Audit Date</dt>
              <dd className="tabular-nums text-ink">{vendor.next_audit_date ?? "—"}</dd>
            </dl>
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-xs">
            <h3 className="text-sm font-semibold text-ink">Reach, TAT & Integration</h3>
            <dl className="grid grid-cols-2 gap-y-2.5">
              <dt className="text-ink-muted">Metro / Tier-1</dt>
              <dd className="tabular-nums text-ink">
                {vendor.pin_coverage?.metro_tier1_pct != null
                  ? `${vendor.pin_coverage.metro_tier1_pct}%`
                  : "—"}
              </dd>
              <dt className="text-ink-muted">India Post Fallback</dt>
              <dd className="text-ink">
                {vendor.india_post_fallback ? "Yes (RPAD / Speed Post)" : "No"}
              </dd>
              <dt className="text-ink-muted">TAT (Local / Metro / ROI)</dt>
              <dd className="tabular-nums text-ink">
                {vendor.tat_config?.local_days ?? "—"} /{" "}
                {vendor.tat_config?.metro_days ?? "—"} /{" "}
                {vendor.tat_config?.rest_of_india_days ?? "—"} days
              </dd>
              <dt className="text-ink-muted">Max Attempts</dt>
              <dd className="tabular-nums text-ink">{vendor.max_delivery_attempts}</dd>
              <dt className="text-ink-muted">Ingestion Mode</dt>
              <dd className="font-mono text-[11px] text-ink">{vendor.ingestion_mode}</dd>
              <dt className="text-ink-muted">Auto POD Push (24h)</dt>
              <dd className="text-ink">{vendor.auto_pod_push_24h ? "Yes" : "No"}</dd>
            </dl>
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-xs">
            <h3 className="text-sm font-semibold text-ink">KYC & Data Security</h3>
            <dl className="grid grid-cols-2 gap-y-2.5">
              <dt className="text-ink-muted">PAN</dt>
              <dd className="font-mono text-ink">{vendor.pan_number || "—"}</dd>
              <dt className="text-ink-muted">GSTIN</dt>
              <dd className="font-mono text-ink">{vendor.gstin || "—"}</dd>
              <dt className="text-ink-muted">Udyam / MSME</dt>
              <dd className="font-mono text-ink">{vendor.udyam_number || "—"}</dd>
              <dt className="text-ink-muted">DPDP Encryption</dt>
              <dd className="text-ink">{vendor.dpdp_encrypted ? "Enabled" : "Not confirmed"}</dd>
              <dt className="text-ink-muted">ISO 27001 / SOC 2</dt>
              <dd className="text-ink">{vendor.iso_soc_certified ? "Certified" : "No"}</dd>
            </dl>
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-xs">
            <h3 className="text-sm font-semibold text-ink">Commercials & Banking</h3>
            <dl className="grid grid-cols-2 gap-y-2.5">
              <dt className="text-ink-muted">Rates (L / M / N)</dt>
              <dd className="tabular-nums text-ink">
                ₹{vendor.rate_card?.local_inr ?? "—"} / ₹
                {vendor.rate_card?.metro_inr ?? "—"} / ₹
                {vendor.rate_card?.national_inr ?? "—"}
              </dd>
              <dt className="text-ink-muted">Print + Env / RTO</dt>
              <dd className="tabular-nums text-ink">
                ₹{vendor.rate_card?.print_envelope_franking_inr ?? "—"} / ₹
                {vendor.rate_card?.rto_inr ?? "—"}
              </dd>
              <dt className="text-ink-muted">Billing Cycle</dt>
              <dd className="text-ink">{vendor.billing_cycle}</dd>
              <dt className="text-ink-muted">Bank / IFSC</dt>
              <dd className="text-ink">
                {vendor.bank_details?.bank_name || "—"}
                {vendor.bank_details?.ifsc ? ` · ${vendor.bank_details.ifsc}` : ""}
              </dd>
              <dt className="text-ink-muted">Account Holder</dt>
              <dd className="text-ink">{vendor.bank_details?.account_holder_name || "—"}</dd>
            </dl>
          </div>

          {vendor.notes && (
            <div className="lg:col-span-2 rounded-2xl border border-border bg-surface p-5 text-xs">
              <h3 className="text-sm font-semibold text-ink">Compliance Notes</h3>
              <p className="mt-2 whitespace-pre-wrap text-ink-muted">{vendor.notes}</p>
            </div>
          )}
        </div>
      )}

      {/* KYC Documents Tab */}
      {tab === "documents" && (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="divide-y divide-border/80">
            {docTypesToShow.map((docType) => {
              const latest = vendor.documents.find((d) => d.doc_type === docType);
              const required =
                MANDATORY_VENDOR_DOC_TYPES.includes(docType) ||
                (docType === "ISO_SOC_CERT" && vendor.iso_soc_certified);
              const isUploading = uploadingType === docType;

              return (
                <div
                  key={docType}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-ink">
                        {VENDOR_DOC_TYPE_LABELS[docType]}
                      </span>
                      {required && (
                        <Badge variant="neutral" size="sm">
                          Required
                        </Badge>
                      )}
                      {latest ? (
                        latest.verified_at ? (
                          <Badge variant="success" size="sm">
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="info" size="sm">
                            Uploaded
                          </Badge>
                        )
                      ) : (
                        <Badge variant="warning" size="sm">
                          Missing
                        </Badge>
                      )}
                    </div>
                    {latest ? (
                      <p className="text-[11px] text-ink-muted">
                        {latest.original_filename} · {formatBytes(latest.file_size_bytes)} · SHA-256{" "}
                        <code className="font-mono">{latest.sha256_hash.slice(0, 12)}…</code>
                      </p>
                    ) : (
                      <p className="text-[11px] text-ink-muted">
                        Accepted: PDF, JPG, PNG, DOCX (max 20 MB)
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {latest && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleDownloadDoc(latest.id)}
                      >
                        <Download strokeWidth={1.5} className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </Button>
                    )}
                    {latest && canManage && !latest.verified_at && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleVerifyDoc(latest.id)}
                      >
                        <FileCheck2 strokeWidth={1.5} className="h-3.5 w-3.5" />
                        <span>Verify</span>
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        size="sm"
                        variant={latest ? "secondary" : "primary"}
                        disabled={isUploading}
                        onClick={() => triggerUpload(docType)}
                      >
                        <Upload strokeWidth={1.5} className="h-3.5 w-3.5" />
                        <span>{isUploading ? "Uploading…" : latest ? "Replace" : "Upload"}</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Portal Users Tab */}
      {tab === "users" && (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <p className="text-xs text-ink-muted">
              Operators sign in at <code className="font-mono">/login</code> and are routed strictly to{" "}
              <code className="font-mono">/vendor</code>.
            </p>
            {canManage && vendor.status !== "REJECTED" && (
              <Button size="sm" onClick={() => setUserModalOpen(true)}>
                <UserPlus strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Add operator</span>
              </Button>
            )}
          </div>

          {vendor.users.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-ink-muted">
              No portal operators provisioned yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-5 py-3">Operator ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3">Last Login (IST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {vendor.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3 font-mono font-semibold text-ink">
                        {u.staff_code ?? "—"}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">{u.full_name}</td>
                      <td className="px-4 py-3 text-ink-muted">{u.email ?? "—"}</td>
                      <td className="px-4 py-3 text-ink-muted">{u.phone ?? "—"}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={u.status === "ACTIVE" ? "success" : "neutral"}
                          size="sm"
                        >
                          {u.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 tabular-nums text-ink-muted">
                        {formatDateIST(u.last_login_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Modals & Drawers */}
      <VendorOnboardingDrawer
        open={editOpen}
        mode="edit"
        initial={vendor}
        onClose={() => setEditOpen(false)}
      />

      <ProvisionVendorUserModal
        open={userModalOpen}
        vendorId={vendor.id}
        vendorCode={vendor.vendor_code}
        onClose={() => setUserModalOpen(false)}
      />

      <Modal
        open={statusModal !== null}
        onClose={() => {
          if (statusBtn !== "loading") {
            setStatusModal(null);
            setStatusReason("");
          }
        }}
        title={statusModal === "SUSPENDED" ? "Suspend Courier Vendor" : "Reject Courier Vendor"}
        subtitle={`This will immediately revoke all active portal sessions for ${vendor.vendor_code} operators.`}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={statusBtn === "loading"}
              onClick={() => {
                setStatusModal(null);
                setStatusReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={statusBtn}
              loadingText="Updating…"
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => statusModal && void handleStatusChange(statusModal, statusReason)}
            >
              {statusModal === "SUSPENDED" ? "Confirm suspension" : "Confirm rejection"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle strokeWidth={1.6} className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              All logged-in operators will be signed out immediately via token-version rotation.
            </span>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Reason (recorded in compliance notes)
            </label>
            <textarea
              rows={3}
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="Enter reason for audit trail…"
              className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}