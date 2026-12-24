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
import { useInvalidatePlatformUsers } from "@/hooks/usePlatformUsers";
import { platformUsersApi } from "@/lib/api/platformUsers";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { PHONE_REGEX } from "@/lib/cases";
import {
  CLIENT_ORG_TYPE_OPTIONS,
  EMAIL_PATTERN,
  GSTIN_PATTERN,
  normalizeOrgCode,
  ORG_CODE_PATTERN,
  PAN_PATTERN,
  sameStringList,
} from "@/lib/platformUsers";
import type {
  ClientOrgCreateRequest,
  ClientOrgDetailResponse,
  ClientOrgType,
  ClientOrgUpdateRequest,
} from "@/types/platformUsers";
import { ChipListInput } from "./ChipListInput";

const SELECT_CLASS =
  "h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none transition-all duration-200 hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:cursor-not-allowed disabled:opacity-60";

export interface ClientOrgFormDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initial?: ClientOrgDetailResponse | null;
  onClose: () => void;
  onSaved?: (org: ClientOrgDetailResponse) => void;
}

export function ClientOrgFormDrawer({
  open,
  mode,
  initial = null,
  onClose,
  onSaved,
}: ClientOrgFormDrawerProps) {
  const { invalidateOrgs } = useInvalidatePlatformUsers();

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [orgType, setOrgType] = useState<ClientOrgType>("NBFC");
  const [serialPrefix, setSerialPrefix] = useState("");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [cin, setCin] = useState("");

  const [registeredAddress, setRegisteredAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");

  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [misEmails, setMisEmails] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    if (!open) return;

    setErrors({});
    setApiError(null);
    setBtnStatus("idle");

    if (mode === "edit" && initial) {
      setCode(initial.code);
      setName(initial.name);
      setOrgType(initial.org_type);
      setSerialPrefix(initial.serial_prefix ?? "");
      setGstin(initial.gstin ?? "");
      setPan(initial.pan ?? "");
      setCin(initial.cin ?? "");
      setRegisteredAddress(initial.registered_address ?? "");
      setCity(initial.city ?? "");
      setStateName(initial.state ?? "");
      setPincode(initial.pincode ?? "");
      setContactName(initial.primary_contact_name ?? "");
      setContactEmail(initial.primary_contact_email ?? "");
      setContactPhone(initial.primary_contact_phone ?? "");
      setMisEmails(initial.mis_recipient_emails ?? []);
      setIsActive(initial.is_active);
    } else {
      setCode("");
      setName("");
      setOrgType("NBFC");
      setSerialPrefix("");
      setGstin("");
      setPan("");
      setCin("");
      setRegisteredAddress("");
      setCity("");
      setStateName("");
      setPincode("");
      setContactName("");
      setContactEmail("");
      setContactPhone("");
      setMisEmails([]);
      setIsActive(true);
    }
  }, [open, mode, initial]);

  function clearError(key: string) {
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};

    if (mode === "create") {
      const normalizedCode = normalizeOrgCode(code);
      if (!ORG_CODE_PATTERN.test(normalizedCode)) {
        errs.code =
          "Use 2–32 uppercase letters, digits, hyphens, or underscores.";
      }
    }

    if (name.trim().length < 2) {
      errs.name = "Enter the organization name (at least 2 characters).";
    }

    if (gstin.trim() && !GSTIN_PATTERN.test(gstin.trim().toUpperCase())) {
      errs.gstin = "GSTIN must be 15 alphanumeric characters.";
    }

    if (pan.trim() && !PAN_PATTERN.test(pan.trim().toUpperCase())) {
      errs.pan = "Enter a valid 10-character PAN (e.g., ABCDE1234F).";
    }

    if (contactEmail.trim() && !EMAIL_PATTERN.test(contactEmail.trim())) {
      errs.primary_contact_email = "Enter a valid email address.";
    }

    if (contactPhone.trim() && !PHONE_REGEX.test(contactPhone.trim())) {
      errs.primary_contact_phone = "Enter a valid phone number.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;

    setApiError(null);
    setBtnStatus("loading");

    try {
      if (mode === "create") {
        const normalizedCode = normalizeOrgCode(code);
        const payload: ClientOrgCreateRequest = {
          code: normalizedCode,
          name: name.trim(),
          org_type: orgType,
          gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
          pan: pan.trim() ? pan.trim().toUpperCase() : null,
          cin: cin.trim() ? cin.trim().toUpperCase() : null,
          registered_address: registeredAddress.trim() || null,
          city: city.trim() || null,
          state: stateName.trim() || null,
          pincode: pincode.trim() || null,
          primary_contact_name: contactName.trim() || null,
          primary_contact_email: contactEmail.trim()
            ? contactEmail.trim().toLowerCase()
            : null,
          primary_contact_phone: contactPhone.trim() || null,
          serial_prefix: serialPrefix.trim()
            ? serialPrefix.trim().toUpperCase()
            : null,
          mis_recipient_emails: misEmails,
        };

        const saved = await platformUsersApi.createClaimantOrg(payload);
        invalidateOrgs(saved.id);
        setBtnStatus("success");
        toast.success(`Added ${saved.name} (${saved.code}).`);
        onSaved?.(saved);
        setTimeout(onClose, 260);
        return;
      }

      if (!initial) return;

      const patch: ClientOrgUpdateRequest = {};
      const nextGstin = gstin.trim() ? gstin.trim().toUpperCase() : null;
      const nextPan = pan.trim() ? pan.trim().toUpperCase() : null;
      const nextCin = cin.trim() ? cin.trim().toUpperCase() : null;
      const nextPrefix = serialPrefix.trim()
        ? serialPrefix.trim().toUpperCase()
        : null;
      const nextAddr = registeredAddress.trim() || null;
      const nextCity = city.trim() || null;
      const nextState = stateName.trim() || null;
      const nextPin = pincode.trim() || null;
      const nextContactName = contactName.trim() || null;
      const nextContactEmail = contactEmail.trim()
        ? contactEmail.trim().toLowerCase()
        : null;
      const nextContactPhone = contactPhone.trim() || null;

      if (name.trim() !== initial.name) patch.name = name.trim();
      if (orgType !== initial.org_type) patch.org_type = orgType;
      if (nextGstin !== (initial.gstin || null)) patch.gstin = nextGstin;
      if (nextPan !== (initial.pan || null)) patch.pan = nextPan;
      if (nextCin !== (initial.cin || null)) patch.cin = nextCin;
      if (nextPrefix !== (initial.serial_prefix || null)) {
        patch.serial_prefix = nextPrefix;
      }
      if (nextAddr !== (initial.registered_address || null)) {
        patch.registered_address = nextAddr;
      }
      if (nextCity !== (initial.city || null)) patch.city = nextCity;
      if (nextState !== (initial.state || null)) patch.state = nextState;
      if (nextPin !== (initial.pincode || null)) patch.pincode = nextPin;
      if (nextContactName !== (initial.primary_contact_name || null)) {
        patch.primary_contact_name = nextContactName;
      }
      if (nextContactEmail !== (initial.primary_contact_email || null)) {
        patch.primary_contact_email = nextContactEmail;
      }
      if (nextContactPhone !== (initial.primary_contact_phone || null)) {
        patch.primary_contact_phone = nextContactPhone;
      }
      if (!sameStringList(misEmails, initial.mis_recipient_emails ?? [])) {
        patch.mis_recipient_emails = misEmails;
      }
      if (isActive !== initial.is_active) patch.is_active = isActive;

      if (Object.keys(patch).length === 0) {
        setBtnStatus("idle");
        toast.info("No changes to save.");
        onClose();
        return;
      }

      const updated = await platformUsersApi.updateClaimantOrg(initial.id, patch);
      invalidateOrgs(initial.id);
      setBtnStatus("success");
      toast.success("Organization updated.");
      onSaved?.(updated);
      setTimeout(onClose, 260);
    } catch (err) {
      const parsed = parseApiError(err);
      setBtnStatus("idle");
      setApiError(parsed);

      if (parsed.code === "ORG_CODE_EXISTS") {
        setErrors((prev) => ({ ...prev, code: parsed.message }));
      }
      if (parsed.code === "ORG_GSTIN_EXISTS") {
        setErrors((prev) => ({ ...prev, gstin: parsed.message }));
      }
      const serverFields = parsed.fieldErrors;
      if (Object.keys(serverFields).length > 0) {
        setErrors((prev) => ({ ...prev, ...serverFields }));
      }
    }
  }

  const deactivating = mode === "edit" && Boolean(initial?.is_active) && !isActive;

  return (
    <Modal
      open={open}
      onClose={btnStatus === "loading" ? () => {} : onClose}
      variant="drawer"
      title={mode === "create" ? "Add organization" : "Edit organization"}
      subtitle={
        mode === "create"
          ? "Register an institutional claimant (NBFC, Bank, MSME, Fintech, or Corporate)."
          : initial
            ? `Updating ${initial.code}`
            : undefined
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
            loadingText={mode === "create" ? "Adding..." : "Saving..."}
            successText={mode === "create" ? "Added" : "Saved"}
            onClick={() => void handleSubmit()}
          >
            {mode === "create" ? "Create organization" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {apiError && (
          <AlertBanner
            variant="error"
            title={
              mode === "create"
                ? "Could not create organization"
                : "Could not save changes"
            }
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Organization code"
            required={mode === "create"}
            placeholder="e.g., ACME_FIN"
            value={code}
            error={errors.code}
            disabled={btnStatus !== "idle" || mode === "edit"}
            hint={
              mode === "edit"
                ? "Code cannot be changed after creation."
                : "Uppercased automatically; spaces convert to _."
            }
            className="font-mono text-xs uppercase"
            onChange={(e) => {
              setCode(normalizeOrgCode(e.target.value));
              clearError("code");
            }}
          />

          <div>
            <label
              htmlFor="org-type-select"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Organization type <span className="text-gold">*</span>
            </label>
            <select
              id="org-type-select"
              value={orgType}
              disabled={btnStatus !== "idle"}
              onChange={(e) => setOrgType(e.target.value as ClientOrgType)}
              className={SELECT_CLASS}
            >
              {CLIENT_ORG_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Input
              label="Legal name"
              required
              placeholder="Acme Financial Services Pvt Ltd"
              value={name}
              error={errors.name}
              disabled={btnStatus !== "idle"}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
            />
          </div>

          <Input
            label="Serial prefix"
            maxLength={24}
            placeholder={code || "ACME"}
            value={serialPrefix}
            disabled={btnStatus !== "idle"}
            hint="Future cases only."
            className="font-mono text-xs uppercase"
            onChange={(e) => setSerialPrefix(e.target.value.toUpperCase())}
          />
        </div>

        {/* Statutory Identifiers */}
        <div className="grid grid-cols-1 gap-4 border-t border-border/80 pt-5 sm:grid-cols-3">
          <Input
            label="GSTIN (optional)"
            maxLength={15}
            placeholder="27ABCDE1234F1Z5"
            value={gstin}
            error={errors.gstin}
            disabled={btnStatus !== "idle"}
            className="font-mono text-xs uppercase"
            onChange={(e) => {
              setGstin(e.target.value.toUpperCase());
              clearError("gstin");
            }}
          />

          <Input
            label="PAN (optional)"
            maxLength={10}
            placeholder="ABCDE1234F"
            value={pan}
            error={errors.pan}
            disabled={btnStatus !== "idle"}
            className="font-mono text-xs uppercase"
            onChange={(e) => {
              setPan(e.target.value.toUpperCase());
              clearError("pan");
            }}
          />

          <Input
            label="CIN (optional)"
            maxLength={21}
            placeholder="U65990DL2020PTC..."
            value={cin}
            disabled={btnStatus !== "idle"}
            className="font-mono text-xs uppercase"
            onChange={(e) => setCin(e.target.value.toUpperCase())}
          />
        </div>

        {/* Registered Office */}
        <div className="space-y-4 border-t border-border/80 pt-5">
          <Input
            label="Registered address (optional)"
            placeholder="Building, street, locality"
            value={registeredAddress}
            disabled={btnStatus !== "idle"}
            onChange={(e) => setRegisteredAddress(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="City"
              placeholder="New Delhi"
              value={city}
              disabled={btnStatus !== "idle"}
              onChange={(e) => setCity(e.target.value)}
            />
            <Input
              label="State"
              placeholder="Delhi"
              value={stateName}
              disabled={btnStatus !== "idle"}
              onChange={(e) => setStateName(e.target.value)}
            />
            <Input
              label="Pincode"
              maxLength={10}
              placeholder="110001"
              value={pincode}
              disabled={btnStatus !== "idle"}
              onChange={(e) => setPincode(e.target.value)}
            />
          </div>
        </div>

        {/* Primary Contact & MIS Emails */}
        <div className="space-y-4 border-t border-border/80 pt-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Contact person"
              placeholder="Meera Nair"
              value={contactName}
              disabled={btnStatus !== "idle"}
              onChange={(e) => setContactName(e.target.value)}
            />
            <Input
              label="Contact email"
              type="email"
              placeholder="legal@acmefin.in"
              value={contactEmail}
              error={errors.primary_contact_email}
              disabled={btnStatus !== "idle"}
              onChange={(e) => {
                setContactEmail(e.target.value);
                clearError("primary_contact_email");
              }}
            />
            <Input
              label="Contact phone"
              type="tel"
              placeholder="+91 98765 43210"
              value={contactPhone}
              error={errors.primary_contact_phone}
              disabled={btnStatus !== "idle"}
              onChange={(e) => {
                setContactPhone(e.target.value);
                clearError("primary_contact_phone");
              }}
            />
          </div>

          <ChipListInput
            label="Weekly MIS recipient emails (optional)"
            value={misEmails}
            onChange={setMisEmails}
            maxItems={20}
            lowercase
            placeholder="mis@acmefin.in (press Enter)"
            hint="Press Enter or comma after each email address."
            disabled={btnStatus !== "idle"}
            validateItem={(item) =>
              EMAIL_PATTERN.test(item) ? null : "Enter a valid email address."
            }
          />
        </div>

        {/* Active toggle (edit only) */}
        {mode === "edit" && (
          <div className="space-y-3 border-t border-border/80 pt-5">
            <div className="rounded-xl border border-border bg-canvas/70 px-3.5 py-3">
              <Checkbox
                checked={isActive}
                disabled={btnStatus !== "idle"}
                onChange={(e) => setIsActive(e.target.checked)}
                label="Organization is active"
                description="Inactive organizations cannot receive new users or cases."
              />
            </div>

            {deactivating && (
              <AlertBanner
                variant="warning"
                title="Disabling organization"
                message="Existing cases stay visible, but staff will not be able to link new claimant users or register new cases under this organization."
              />
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}