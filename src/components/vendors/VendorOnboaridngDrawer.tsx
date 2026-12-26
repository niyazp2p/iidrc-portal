"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertBanner,
  Button,
  Checkbox,
  Input,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { useInvalidateVendors } from "@/hooks/useVendors";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { vendorsApi } from "@/lib/api/vendors";
import { cn } from "@/lib/utils";
import {
  STANDARD_NDR_CODES,
  STANDARD_WEBHOOK_EVENTS,
  VENDOR_CATEGORY_OPTIONS,
  VENDOR_CONSTITUTION_OPTIONS,
  VENDOR_INGESTION_OPTIONS,
} from "@/lib/vendors";
import type {
  VendorCategory,
  VendorConstitution,
  VendorCreateRequest,
  VendorDetailResponse,
  VendorIngestionMode,
} from "@/types/vendors";

type TabId = "entity" | "capabilities" | "kyc" | "signoff";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "entity", label: "1–2. Entity & Ops" },
  { id: "capabilities", label: "3–4. Reach & API" },
  { id: "kyc", label: "5–6. KYC & Bank" },
  { id: "signoff", label: "8. Sign-Off" },
];

export interface VendorOnboardingDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initial?: VendorDetailResponse | null;
  onClose: () => void;
  onSaved?: (vendor: VendorDetailResponse) => void;
}

function toNum(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function VendorOnboardingDrawer({
  open,
  mode,
  initial = null,
  onClose,
  onSaved,
}: VendorOnboardingDrawerProps) {
  const invalidate = useInvalidateVendors();
  const [tab, setTab] = useState<TabId>("entity");
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);

  // Sec 1–2
  const [category, setCategory] = useState<VendorCategory>("PRIVATE_COURIER");
  const [nextAuditDate, setNextAuditDate] = useState("");
  const [legalEntityName, setLegalEntityName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [constitution, setConstitution] = useState<VendorConstitution>("PVT_LTD");
  const [regLine1, setRegLine1] = useState("");
  const [regCity, setRegCity] = useState("");
  const [regState, setRegState] = useState("");
  const [regPin, setRegPin] = useState("");
  const [hubLine1, setHubLine1] = useState("");
  const [hubPin, setHubPin] = useState("");
  const [amName, setAmName] = useState("");
  const [amDesig, setAmDesig] = useState("");
  const [escPhone, setEscPhone] = useState("");
  const [escEmail, setEscEmail] = useState("");
  const [dpoEmail, setDpoEmail] = useState("");

  // Sec 3–4
  const [metroPct, setMetroPct] = useState("");
  const [ruralCount, setRuralCount] = useState("");
  const [indiaPostFallback, setIndiaPostFallback] = useState(true);
  const [printHrs, setPrintHrs] = useState("");
  const [tatLocal, setTatLocal] = useState("");
  const [tatMetro, setTatMetro] = useState("");
  const [tatRoi, setTatRoi] = useState("");
  const [maxAttempts, setMaxAttempts] = useState<2 | 3>(3);
  const [ndrCodes, setNdrCodes] = useState<string[]>([
    "REFUSED",
    "DOOR_LOCKED",
    "SHIFTED",
    "INCOMPLETE_ADDRESS",
  ]);
  const [podSig, setPodSig] = useState(true);
  const [podGeo, setPodGeo] = useState(true);
  const [podLog, setPodLog] = useState(true);
  const [podCard, setPodCard] = useState(false);
  const [ingestionMode, setIngestionMode] =
    useState<VendorIngestionMode>("VENDOR_PORTAL");
  const [supportsBinding, setSupportsBinding] = useState(true);
  const [webhookEvents, setWebhookEvents] = useState<string[]>([
    "MANIFESTED",
    "IN_TRANSIT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "REFUSED",
    "RTO_INITIATED",
  ]);
  const [autoPod24h, setAutoPod24h] = useState(false);

  // Sec 5–6
  const [pan, setPan] = useState("");
  const [gstin, setGstin] = useState("");
  const [udyam, setUdyam] = useState("");
  const [dpdpEncrypted, setDpdpEncrypted] = useState(true);
  const [retentionDays, setRetentionDays] = useState("30");
  const [isoCertified, setIsoCertified] = useState(false);
  const [rateLocal, setRateLocal] = useState("");
  const [rateMetro, setRateMetro] = useState("");
  const [rateNational, setRateNational] = useState("");
  const [ratePrint, setRatePrint] = useState("");
  const [rateRto, setRateRto] = useState("");
  const [billingCycle, setBillingCycle] = useState("MONTHLY_CONSOLIDATED");
  const [bankHolder, setBankHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [bankAcc, setBankAcc] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");

  // Sec 8 & 3 Checks
  const [verEvidentiary, setVerEvidentiary] = useState(false);
  const [verBinding, setVerBinding] = useState(false);
  const [verNda, setVerNda] = useState(false);
  const [declAccepted, setDeclAccepted] = useState(false);
  const [sigName, setSigName] = useState("");
  const [sigDesig, setSigDesig] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setTab("entity");
    setApiError(null);
    setBtnStatus("idle");

    if (mode === "edit" && initial) {
      setCategory(initial.category);
      setNextAuditDate(initial.next_audit_date ?? "");
      setLegalEntityName(initial.legal_entity_name ?? "");
      setBrandName(initial.brand_name ?? "");
      setConstitution(initial.constitution);
      setRegLine1(initial.registered_address?.line1 ?? "");
      setRegCity(initial.registered_address?.city ?? "");
      setRegState(initial.registered_address?.state ?? "");
      setRegPin(initial.registered_address?.pincode ?? "");
      setHubLine1(initial.dispatch_hub_address?.line1 ?? "");
      setHubPin(initial.dispatch_hub_address?.pincode ?? "");
      setAmName(initial.account_manager?.name ?? "");
      setAmDesig(initial.account_manager?.designation ?? "");
      setEscPhone(initial.escalation_contact?.phone ?? "");
      setEscEmail(initial.escalation_contact?.email ?? "");
      setDpoEmail(initial.dpo_contact?.email ?? "");

      setMetroPct(
        initial.pin_coverage?.metro_tier1_pct != null
          ? String(initial.pin_coverage.metro_tier1_pct)
          : ""
      );
      setRuralCount(
        initial.pin_coverage?.tier2_tier3_rural_count != null
          ? String(initial.pin_coverage.tier2_tier3_rural_count)
          : ""
      );
      setIndiaPostFallback(Boolean(initial.pin_coverage?.india_post_fallback));
      setPrintHrs(
        initial.tat_config?.print_to_handover_hours != null
          ? String(initial.tat_config.print_to_handover_hours)
          : ""
      );
      setTatLocal(
        initial.tat_config?.local_days != null
          ? String(initial.tat_config.local_days)
          : ""
      );
      setTatMetro(
        initial.tat_config?.metro_days != null
          ? String(initial.tat_config.metro_days)
          : ""
      );
      setTatRoi(
        initial.tat_config?.rest_of_india_days != null
          ? String(initial.tat_config.rest_of_india_days)
          : ""
      );
      setMaxAttempts(initial.max_delivery_attempts === 2 ? 2 : 3);
      setNdrCodes(initial.supported_ndr_codes ?? []);
      setPodSig(Boolean(initial.pod_capabilities?.recipient_signature_and_id));
      setPodGeo(Boolean(initial.pod_capabilities?.geo_tagged_photo_on_ndr));
      setPodLog(Boolean(initial.pod_capabilities?.digital_tracking_log_export));
      setPodCard(Boolean(initial.pod_capabilities?.physical_signed_pod_card_return));
      setIngestionMode(initial.ingestion_mode);
      setSupportsBinding(Boolean(initial.supports_case_id_binding));
      setWebhookEvents(initial.webhook_events ?? []);
      setAutoPod24h(Boolean(initial.auto_pod_push_24h));

      setPan(initial.pan_number ?? "");
      setGstin(initial.gstin ?? "");
      setUdyam(initial.udyam_number ?? "");
      setDpdpEncrypted(Boolean(initial.dpdp_encrypted));
      setRetentionDays(String(initial.data_retention_days ?? 30));
      setIsoCertified(Boolean(initial.iso_soc_certified));
      setRateLocal(initial.rate_card?.local_inr != null ? String(initial.rate_card.local_inr) : "");
      setRateMetro(initial.rate_card?.metro_inr != null ? String(initial.rate_card.metro_inr) : "");
      setRateNational(initial.rate_card?.national_inr != null ? String(initial.rate_card.national_inr) : "");
      setRatePrint(initial.rate_card?.print_envelope_franking_inr != null ? String(initial.rate_card.print_envelope_franking_inr) : "");
      setRateRto(initial.rate_card?.rto_inr != null ? String(initial.rate_card.rto_inr) : "");
      setBillingCycle(initial.billing_cycle ?? "MONTHLY_CONSOLIDATED");
      setBankHolder(initial.bank_details?.account_holder_name ?? "");
      setBankName(initial.bank_details?.bank_name ?? "");
      setBankBranch(initial.bank_details?.branch ?? "");
      setBankAcc(initial.bank_details?.account_number ?? "");
      setBankIfsc(initial.bank_details?.ifsc ?? "");

      setVerEvidentiary(Boolean(initial.verified_evidentiary_validity));
      setVerBinding(Boolean(initial.verified_case_id_binding));
      setVerNda(Boolean(initial.verified_nda_data_purge));
      setDeclAccepted(Boolean(initial.declaration_accepted));
      setSigName(initial.signatory_name ?? "");
      setSigDesig(initial.signatory_designation ?? "");
      setNotes(initial.notes ?? "");
    } else {
      setCategory("PRIVATE_COURIER");
      setNextAuditDate("");
      setLegalEntityName("");
      setBrandName("");
      setConstitution("PVT_LTD");
      setRegLine1("");
      setRegCity("");
      setRegState("");
      setRegPin("");
      setHubLine1("");
      setHubPin("");
      setAmName("");
      setAmDesig("");
      setEscPhone("");
      setEscEmail("");
      setDpoEmail("");
      setMetroPct("");
      setRuralCount("");
      setIndiaPostFallback(true);
      setPrintHrs("");
      setTatLocal("");
      setTatMetro("");
      setTatRoi("");
      setMaxAttempts(3);
      setNdrCodes(["REFUSED", "DOOR_LOCKED", "SHIFTED", "INCOMPLETE_ADDRESS"]);
      setPodSig(true);
      setPodGeo(true);
      setPodLog(true);
      setPodCard(false);
      setIngestionMode("VENDOR_PORTAL");
      setSupportsBinding(true);
      setWebhookEvents(["MANIFESTED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "REFUSED", "RTO_INITIATED"]);
      setAutoPod24h(false);
      setPan("");
      setGstin("");
      setUdyam("");
      setDpdpEncrypted(true);
      setRetentionDays("30");
      setIsoCertified(false);
      setRateLocal("");
      setRateMetro("");
      setRateNational("");
      setRatePrint("");
      setRateRto("");
      setBillingCycle("MONTHLY_CONSOLIDATED");
      setBankHolder("");
      setBankName("");
      setBankBranch("");
      setBankAcc("");
      setBankIfsc("");
      setVerEvidentiary(false);
      setVerBinding(false);
      setVerNda(false);
      setDeclAccepted(false);
      setSigName("");
      setSigDesig("");
      setNotes("");
    }
  }, [open, mode, initial]);

  function toggleItem(list: string[], value: string, setter: (v: string[]) => void) {
    if (list.includes(value)) setter(list.filter((i) => i !== value));
    else setter([...list, value]);
  }

  async function handleSubmit() {
    if (legalEntityName.trim().length < 2) {
      setTab("entity");
      toast.error("Registered legal entity name is required.");
      return;
    }

    setApiError(null);
    setBtnStatus("loading");

    const payload: VendorCreateRequest = {
      category,
      next_audit_date: nextAuditDate.trim() || null,
      legal_entity_name: legalEntityName.trim(),
      brand_name: brandName.trim() || null,
      constitution,
      registered_address: {
        line1: regLine1.trim() || null,
        city: regCity.trim() || null,
        state: regState.trim() || null,
        pincode: regPin.trim() || null,
      },
      dispatch_hub_address:
        hubLine1.trim() || hubPin.trim()
          ? { line1: hubLine1.trim() || null, pincode: hubPin.trim() || null }
          : null,
      account_manager: {
        name: amName.trim() || null,
        designation: amDesig.trim() || null,
      },
      escalation_contact: {
        phone: escPhone.trim() || null,
        email: escEmail.trim() || null,
      },
      dpo_contact: dpoEmail.trim() ? { email: dpoEmail.trim() } : null,
      pin_coverage: {
        metro_tier1_pct: toNum(metroPct),
        tier2_tier3_rural_count: toNum(ruralCount),
        india_post_fallback: indiaPostFallback,
      },
      tat_config: {
        print_to_handover_hours: toNum(printHrs),
        local_days: toNum(tatLocal),
        metro_days: toNum(tatMetro),
        rest_of_india_days: toNum(tatRoi),
      },
      max_delivery_attempts: maxAttempts,
      supported_ndr_codes: ndrCodes,
      pod_capabilities: {
        recipient_signature_and_id: podSig,
        geo_tagged_photo_on_ndr: podGeo,
        digital_tracking_log_export: podLog,
        physical_signed_pod_card_return: podCard,
      },
      ingestion_mode: ingestionMode,
      supports_case_id_binding: supportsBinding,
      webhook_events: webhookEvents,
      auto_pod_push_24h: autoPod24h,
      pan_number: pan.trim().toUpperCase() || null,
      gstin: gstin.trim().toUpperCase() || null,
      udyam_number: udyam.trim().toUpperCase() || null,
      dpdp_encrypted: dpdpEncrypted,
      data_retention_days: Math.min(365, Math.max(7, Number(retentionDays) || 30)),
      iso_soc_certified: isoCertified,
      rate_card: {
        local_inr: toNum(rateLocal),
        metro_inr: toNum(rateMetro),
        national_inr: toNum(rateNational),
        print_envelope_franking_inr: toNum(ratePrint),
        rto_inr: toNum(rateRto),
      },
      billing_cycle: billingCycle.trim() || "MONTHLY_CONSOLIDATED",
      bank_details: {
        account_holder_name: bankHolder.trim() || null,
        bank_name: bankName.trim() || null,
        branch: bankBranch.trim() || null,
        account_number: bankAcc.trim() || null,
        ifsc: bankIfsc.trim().toUpperCase() || null,
      },
      verified_evidentiary_validity: verEvidentiary,
      verified_case_id_binding: verBinding,
      verified_nda_data_purge: verNda,
      declaration_accepted: declAccepted,
      signatory_name: sigName.trim() || null,
      signatory_designation: sigDesig.trim() || null,
      notes: notes.trim() || null,
    };

    try {
      const saved =
        mode === "create"
          ? await vendorsApi.create(payload)
          : await vendorsApi.update(initial!.id, payload);
      invalidate(saved.id);
      setBtnStatus("success");
      toast.success(
        mode === "create"
          ? `Vendor ${saved.vendor_code} onboarded as Pending Review.`
          : `Vendor ${saved.vendor_code} updated.`
      );
      onSaved?.(saved);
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
      title={mode === "create" ? "Onboard Courier Vendor" : "Edit Courier Vendor"}
      subtitle="ODR Legal Notice Courier onboarding form (Sections 1–8). Upload KYC documents on the vendor detail page."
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
            loadingText={mode === "create" ? "Creating…" : "Saving…"}
            successText="Saved"
            onClick={() => void handleSubmit()}
          >
            {mode === "create" ? "Create vendor" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not save vendor"
            message={apiError.message}
          />
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-border pb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                tab === t.id
                  ? "border border-gold/40 bg-gold-soft text-ink"
                  : "text-ink-muted hover:text-ink"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "entity" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  Vendor category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VendorCategory)}
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink outline-none focus:border-gold"
                >
                  {VENDOR_CATEGORY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Next audit date"
                type="date"
                value={nextAuditDate}
                onChange={(e) => setNextAuditDate(e.target.value)}
              />
            </div>

            <Input
              label="Registered legal entity name"
              required
              placeholder="Apex Legal Logistics Pvt. Ltd."
              value={legalEntityName}
              onChange={(e) => setLegalEntityName(e.target.value)}
            />

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Input
                label="Brand / trade name"
                placeholder="Apex Post"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  Entity constitution *
                </label>
                <select
                  value={constitution}
                  onChange={(e) =>
                    setConstitution(e.target.value as VendorConstitution)
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink outline-none focus:border-gold"
                >
                  {VENDOR_CONSTITUTION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Input
              label="Registered office address"
              placeholder="Building, street, locality"
              value={regLine1}
              onChange={(e) => setRegLine1(e.target.value)}
            />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <Input
                label="City"
                value={regCity}
                onChange={(e) => setRegCity(e.target.value)}
              />
              <Input
                label="State"
                value={regState}
                onChange={(e) => setRegState(e.target.value)}
              />
              <Input
                label="PIN code"
                placeholder="110001"
                value={regPin}
                onChange={(e) => setRegPin(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input
                  label="Dispatch / printing hub address (optional)"
                  value={hubLine1}
                  onChange={(e) => setHubLine1(e.target.value)}
                />
              </div>
              <Input
                label="Hub PIN"
                value={hubPin}
                onChange={(e) => setHubPin(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Input
                label="Account manager name"
                value={amName}
                onChange={(e) => setAmName(e.target.value)}
              />
              <Input
                label="Designation"
                value={amDesig}
                onChange={(e) => setAmDesig(e.target.value)}
              />
              <Input
                label="Ops escalation phone"
                placeholder="+91 98765 43210"
                value={escPhone}
                onChange={(e) => setEscPhone(e.target.value)}
              />
              <Input
                label="Ops escalation email"
                type="email"
                value={escEmail}
                onChange={(e) => setEscEmail(e.target.value)}
              />
            </div>
            <Input
              label="Data Protection / InfoSec officer email"
              type="email"
              value={dpoEmail}
              onChange={(e) => setDpoEmail(e.target.value)}
            />
          </div>
        )}

        {tab === "capabilities" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Input
                label="Metro & Tier-1 coverage (%)"
                type="number"
                value={metroPct}
                onChange={(e) => setMetroPct(e.target.value)}
              />
              <Input
                label="Tier-2/3/Rural PINs covered"
                type="number"
                value={ruralCount}
                onChange={(e) => setRuralCount(e.target.value)}
              />
            </div>

            <Checkbox
              checked={indiaPostFallback}
              onChange={(e) => setIndiaPostFallback(e.target.checked)}
              label="Fallback to India Post (RPAD / Speed Post)"
              description="Required for non-serviceable PINs and critical statutory service."
            />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Input
                label="Print TAT (hrs)"
                type="number"
                value={printHrs}
                onChange={(e) => setPrintHrs(e.target.value)}
              />
              <Input
                label="Local (days)"
                type="number"
                value={tatLocal}
                onChange={(e) => setTatLocal(e.target.value)}
              />
              <Input
                label="Metro (days)"
                type="number"
                value={tatMetro}
                onChange={(e) => setTatMetro(e.target.value)}
              />
              <Input
                label="ROI (days)"
                type="number"
                value={tatRoi}
                onChange={(e) => setTatRoi(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                Delivery attempts before RTO
              </label>
              <div className="flex gap-2">
                {([2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMaxAttempts(n)}
                    className={cn(
                      "rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer",
                      maxAttempts === n
                        ? "border-gold/50 bg-gold-soft text-ink"
                        : "border-border bg-surface text-ink-muted"
                    )}
                  >
                    {n} Attempts
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-ink">Supported NDR reason codes</p>
              <div className="flex flex-wrap gap-2">
                {STANDARD_NDR_CODES.map((c) => {
                  const active = ndrCodes.includes(c.code);
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => toggleItem(ndrCodes, c.code, setNdrCodes)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs cursor-pointer",
                        active
                          ? "border-gold/50 bg-gold-soft text-ink"
                          : "border-border bg-surface text-ink-muted"
                      )}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5">
              <p className="text-xs font-semibold text-ink">Court-admissible POD capabilities</p>
              <Checkbox
                checked={podSig}
                onChange={(e) => setPodSig(e.target.checked)}
                label="Recipient signature + relationship + mobile/ID capture"
              />
              <Checkbox
                checked={podGeo}
                onChange={(e) => setPodGeo(e.target.checked)}
                label="Geo-tagged & timestamped photo (Refused / Door Locked)"
              />
              <Checkbox
                checked={podLog}
                onChange={(e) => setPodLog(e.target.checked)}
                label="Digital tracking history log (CSV/PDF exportable per Case ID)"
              />
              <Checkbox
                checked={podCard}
                onChange={(e) => setPodCard(e.target.checked)}
                label="Physical signed POD card return (RPAD / AD)"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                Data ingestion mode
              </label>
              <select
                value={ingestionMode}
                onChange={(e) =>
                  setIngestionMode(e.target.value as VendorIngestionMode)
                }
                className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink outline-none focus:border-gold"
              >
                {VENDOR_INGESTION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Checkbox
                checked={supportsBinding}
                onChange={(e) => setSupportsBinding(e.target.checked)}
                label="Supports Case ID / Loan ID reference_number binding on AWB & POD"
              />
              <Checkbox
                checked={autoPod24h}
                onChange={(e) => setAutoPod24h(e.target.checked)}
                label="Auto-pushes signed POD within 24 hours of delivery"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-ink">Supported webhook events</p>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_WEBHOOK_EVENTS.map((ev) => {
                  const active = webhookEvents.includes(ev);
                  return (
                    <button
                      key={ev}
                      type="button"
                      onClick={() =>
                        toggleItem(webhookEvents, ev, setWebhookEvents)
                      }
                      className={cn(
                        "rounded-full border px-2.5 py-1 font-mono text-[11px] cursor-pointer",
                        active
                          ? "border-gold/50 bg-gold-soft text-ink"
                          : "border-border bg-surface text-ink-muted"
                      )}
                    >
                      {ev}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === "kyc" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <Input
                label="PAN number"
                placeholder="ABCDE1234F"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
              />
              <Input
                label="GSTIN"
                placeholder="07ABCDE1234F1Z5"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
              />
              <Input
                label="MSME / Udyam (optional)"
                value={udyam}
                onChange={(e) => setUdyam(e.target.value.toUpperCase())}
              />
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5">
              <Checkbox
                checked={dpdpEncrypted}
                onChange={(e) => setDpdpEncrypted(e.target.checked)}
                label="Borrower data encrypted in transit & at rest (DPDP)"
              />
              <Checkbox
                checked={isoCertified}
                onChange={(e) => setIsoCertified(e.target.checked)}
                label="ISO 27001 or SOC 2 certified (attach certificate after save)"
              />
              <div className="pt-2">
                <Input
                  label="Data retention / purge limit post-delivery (days)"
                  type="number"
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(e.target.value)}
                />
              </div>
            </div>

            <p className="text-xs font-semibold text-ink">Rate card (INR per notice)</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Input label="Local" type="number" value={rateLocal} onChange={(e) => setRateLocal(e.target.value)} />
              <Input label="Metro" type="number" value={rateMetro} onChange={(e) => setRateMetro(e.target.value)} />
              <Input label="National" type="number" value={rateNational} onChange={(e) => setRateNational(e.target.value)} />
              <Input label="Print+Env" type="number" value={ratePrint} onChange={(e) => setRatePrint(e.target.value)} />
              <Input label="RTO" type="number" value={rateRto} onChange={(e) => setRateRto(e.target.value)} />
            </div>

            <Input
              label="Billing cycle"
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value)}
            />

            <p className="text-xs font-semibold text-ink">Banking details</p>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Input label="Account holder name" value={bankHolder} onChange={(e) => setBankHolder(e.target.value)} />
              <Input label="Bank name" value={bankName} onChange={(e) => setBankName(e.target.value)} />
              <Input label="Branch" value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} />
              <Input label="Account number" value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} />
              <Input label="IFSC" placeholder="HDFC0001234" value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value.toUpperCase())} />
            </div>
          </div>
        )}

        {tab === "signoff" && (
          <div className="space-y-4">
            <div className="space-y-2.5 rounded-xl border border-gold/30 bg-gold-soft/45 p-4">
              <p className="text-xs font-semibold text-ink">
                3 Critical Pre-Go-Live Verification Checks
              </p>
              <Checkbox
                checked={verEvidentiary}
                onChange={(e) => setVerEvidentiary(e.target.checked)}
                label="Evidentiary validity verified"
                description="Captures receiver name, relationship, GPS, timestamp, photo on NDR — or uses India Post Speed Post / RPAD."
              />
              <Checkbox
                checked={verBinding}
                onChange={(e) => setVerBinding(e.target.checked)}
                label="Case ID ↔ AWB binding verified"
                description="Vendor accepts ODR Case ID as reference_number during manifest upload."
              />
              <Checkbox
                checked={verNda}
                onChange={(e) => setVerNda(e.target.checked)}
                label="Strict NDA & data purge verified"
                description="SLA binds vendor to purge printed/uploaded notice PDFs after the retention window."
              />
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-canvas/60 p-4">
              <Checkbox
                checked={declAccepted}
                onChange={(e) => setDeclAccepted(e.target.checked)}
                label="Declaration & confidentiality sign-off accepted"
                description="Vendor certifies all borrower data is treated as strictly confidential legal communication."
              />
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Input
                  label="Authorized signatory name"
                  value={sigName}
                  onChange={(e) => setSigName(e.target.value)}
                />
                <Input
                  label="Designation"
                  value={sigDesig}
                  onChange={(e) => setSigDesig(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                Internal compliance notes
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Audit observations, SLA exceptions, or onboarding remarks…"
                className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}