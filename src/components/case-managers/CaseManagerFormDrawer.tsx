"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, CheckCircle2, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Checkbox,
  Input,
  PasswordStrength,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { useInvalidateCaseManagers } from "@/hooks/useCaseManagers";
import { caseManagersApi } from "@/lib/api/caseManagers";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { PHONE_REGEX } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { passwordSchema } from "@/lib/validators";
import type {
  CaseManagerAdminCreate,
  CaseManagerAdminUpdate,
  CaseManagerCreateResponse,
  CaseManagerDetailResponse,
  CaseManagerListItem,
  CaseManagerUpdateResponse,
} from "@/types/caseManagers";
import type { UserStatus } from "@/types/rbac";
import { SpecializationChips } from "./SpecializationChips";

const STATUS_OPTIONS: Array<{ value: UserStatus; label: string }> = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "LOCKED", label: "Locked" },
  { value: "PENDING", label: "Pending" },
];

type EditableManager = CaseManagerDetailResponse | (CaseManagerListItem & { notes?: string | null });

export interface CaseManagerFormDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initial?: EditableManager | null;
  onClose: () => void;
  onCreated?: (res: CaseManagerCreateResponse) => void;
  onUpdated?: (res: CaseManagerUpdateResponse) => void;
}

function sameStringList(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, idx) => item === b[idx]);
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label}
      className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface px-2 text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
    >
      {copied ? (
        <Check strokeWidth={1.8} className="h-3 w-3 text-emerald-600" />
      ) : (
        <Copy strokeWidth={1.5} className="h-3 w-3" />
      )}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function CaseManagerFormDrawer({
  open,
  mode,
  initial = null,
  onClose,
  onCreated,
  onUpdated,
}: CaseManagerFormDrawerProps) {
  const invalidateCaseManagers = useInvalidateCaseManagers();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [specializations, setSpecializations] = useState<string[]>([]);
  const [maxActiveCases, setMaxActiveCases] = useState("50");
  const [isAvailable, setIsAvailable] = useState(true);
  const [notes, setNotes] = useState("");

  // Create-only custom password toggle
  const [useCustomPassword, setUseCustomPassword] = useState(false);
  const [password, setPassword] = useState("");

  // Edit-only status + audit reason
  const [accountStatus, setAccountStatus] = useState<UserStatus>("ACTIVE");
  const [reason, setReason] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [createdReceipt, setCreatedReceipt] =
    useState<CaseManagerCreateResponse | null>(null);

  useEffect(() => {
    if (!open) return;

    setErrors({});
    setApiError(null);
    setBtnStatus("idle");
    setCreatedReceipt(null);
    setUseCustomPassword(false);
    setPassword("");
    setReason("");

    if (mode === "edit" && initial) {
      setFullName(initial.full_name ?? "");
      setEmail(initial.email ?? "");
      setPhone(initial.phone ?? "");
      setDepartment(initial.department ?? "");
      setDesignation(initial.designation ?? "");
      setSpecializations(initial.specializations ?? []);
      setMaxActiveCases(String(initial.max_active_cases ?? 50));
      setIsAvailable(initial.is_available_for_assignment ?? true);
      setNotes(initial.notes ?? "");
      setAccountStatus(initial.status ?? "ACTIVE");
    } else {
      setFullName("");
      setEmail("");
      setPhone("");
      setDepartment("");
      setDesignation("");
      setSpecializations([]);
      setMaxActiveCases("50");
      setIsAvailable(true);
      setNotes("");
      setAccountStatus("ACTIVE");
    }
  }, [open, mode, initial]);

  const isStatusChanging =
    mode === "edit" && Boolean(initial) && accountStatus !== initial?.status;
  const isLeavingActive =
    isStatusChanging &&
    initial?.status === "ACTIVE" &&
    accountStatus !== "ACTIVE";

  function clearError(field: string) {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};

    if (fullName.trim().length < 2) {
      errs.full_name = "Enter full name (at least 2 characters).";
    }
    if (mode === "create") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        errs.email = "Enter a valid work email address.";
      }
      if (useCustomPassword) {
        const pwCheck = passwordSchema.safeParse(password);
        if (!pwCheck.success) {
          errs.password = pwCheck.error.issues[0]?.message ?? "Invalid password.";
        }
      }
    }
    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      errs.phone = "Enter a valid phone number (e.g., +91 98765 43210).";
    }

    const cap = Number(maxActiveCases);
    if (!Number.isInteger(cap) || cap < 1 || cap > 1000) {
      errs.max_active_cases = "Enter a whole number between 1 and 1,000.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;

    setApiError(null);
    setBtnStatus("loading");

    try {
      const cap = Number(maxActiveCases);

      if (mode === "create") {
        const payload: CaseManagerAdminCreate = {
          email: email.trim().toLowerCase(),
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          department: department.trim() || null,
          designation: designation.trim() || null,
          specializations,
          max_active_cases: cap,
          is_available_for_assignment: isAvailable,
          notes: notes.trim() || null,
        };
        if (useCustomPassword && password.length > 0) {
          payload.password = password;
        }

        const res = await caseManagersApi.create(payload);
        invalidateCaseManagers(res.user_id);
        setBtnStatus("idle");
        setCreatedReceipt(res);
        onCreated?.(res);
        toast.success(`Added ${res.full_name} (${res.staff_code ?? "CM"}).`);
        return;
      }

      if (!initial) return;

      const patch: CaseManagerAdminUpdate = {};
      if (fullName.trim() !== initial.full_name) {
        patch.full_name = fullName.trim();
      }
      if ((phone.trim() || null) !== (initial.phone || null)) {
        patch.phone = phone.trim() || null;
      }
      if ((department.trim() || null) !== (initial.department || null)) {
        patch.department = department.trim() || null;
      }
      if ((designation.trim() || null) !== (initial.designation || null)) {
        patch.designation = designation.trim() || null;
      }
      if (!sameStringList(specializations, initial.specializations ?? [])) {
        patch.specializations = specializations;
      }
      if (cap !== initial.max_active_cases) {
        patch.max_active_cases = cap;
      }
      if (isAvailable !== initial.is_available_for_assignment) {
        patch.is_available_for_assignment = isAvailable;
      }
      if ((notes.trim() || null) !== (initial.notes || null)) {
        patch.notes = notes.trim() || null;
      }
      if (accountStatus !== initial.status) {
        patch.status = accountStatus;
      }
      if (reason.trim()) {
        patch.reason = reason.trim();
      }

      if (Object.keys(patch).length === 0) {
        setBtnStatus("idle");
        toast.info("No changes to save.");
        onClose();
        return;
      }

      const res = await caseManagersApi.update(initial.user_id, patch);
      invalidateCaseManagers(initial.user_id);
      setBtnStatus("success");
      onUpdated?.(res);

      if (res.active_cases_requiring_reassignment > 0) {
        toast.warning(res.message, { duration: 7000 });
      } else {
        toast.success("Case Manager profile updated.");
      }

      setTimeout(onClose, 260);
    } catch (err) {
      const parsed = parseApiError(err);
      setBtnStatus("idle");
      setApiError(parsed);

      if (parsed.code === "EMAIL_EXISTS") {
        setErrors((prev) => ({
          ...prev,
          email: "An account with this email already exists.",
        }));
      }

      const serverFields = parsed.fieldErrors;
      if (Object.keys(serverFields).length > 0) {
        setErrors((prev) => ({ ...prev, ...serverFields }));
      }
    }
  }

  return (
    <Modal
      open={open}
      onClose={btnStatus === "loading" ? () => {} : onClose}
      variant="drawer"
      title={
        createdReceipt
          ? "Case Manager provisioned"
          : mode === "create"
            ? "Add Case Manager"
            : "Edit Case Manager"
      }
      subtitle={
        createdReceipt
          ? "Share these sign-in details carefully. The user will set a new password on first login."
          : mode === "create"
            ? "Creates a staff account with a sequential IIDRC-CM ID and workload profile."
            : initial?.staff_code
              ? `Updating profile for ${initial.staff_code}`
              : "Update profile details, capacity limit, or account status."
      }
      footer={
        createdReceipt ? (
          <>
            <Link href={`/case-managers/${createdReceipt.user_id}`}>
              <Button variant="secondary" size="sm" onClick={onClose}>
                <span>View profile</span>
                <ArrowRight strokeWidth={1.5} className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </>
        ) : (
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
              loadingText={mode === "create" ? "Creating..." : "Saving..."}
              successText={mode === "create" ? "Created" : "Saved"}
              onClick={() => void handleSubmit()}
            >
              {mode === "create" ? "Create account" : "Save changes"}
            </Button>
          </>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {createdReceipt ? (
          <motion.div
            key="cm-receipt"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_SLEEK }}
            className="space-y-5"
          >
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
              <CheckCircle2
                strokeWidth={1.6}
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
              />
              <div className="min-w-0 text-xs leading-relaxed text-emerald-950">
                <p className="font-semibold">{createdReceipt.message}</p>
                <p className="mt-0.5 opacity-85">
                  A password update is required the first time they sign in.
                </p>
              </div>
            </div>

            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-canvas/55 text-xs">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-[11px] text-ink-muted">Staff ID</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-ink">
                    {createdReceipt.staff_code ?? "—"}
                  </p>
                </div>
                {createdReceipt.staff_code && (
                  <CopyButton
                    value={createdReceipt.staff_code}
                    label="Copy staff ID"
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-ink-muted">Work email</p>
                  <p className="mt-0.5 truncate font-medium text-ink">
                    {createdReceipt.email ?? "—"}
                  </p>
                </div>
                {createdReceipt.email && (
                  <CopyButton value={createdReceipt.email} label="Copy email" />
                )}
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-[11px] text-ink-muted">Welcome email</span>
                <Badge
                  variant={createdReceipt.email_queued ? "success" : "warning"}
                  size="sm"
                  dot
                >
                  {createdReceipt.email_queued ? "Queued" : "Not queued"}
                </Badge>
              </div>

              {createdReceipt.debug_temporary_password && (
                <div className="flex items-center justify-between gap-3 bg-gold-soft/75 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-gold-hover">
                      Temporary password (demo mode)
                    </p>
                    <p className="mt-0.5 truncate font-mono text-sm font-semibold text-ink">
                      {createdReceipt.debug_temporary_password}
                    </p>
                  </div>
                  <CopyButton
                    value={createdReceipt.debug_temporary_password}
                    label="Copy temporary password"
                  />
                </div>
              )}
            </div>

            {!createdReceipt.email_queued &&
              !createdReceipt.debug_temporary_password && (
                <AlertBanner
                  variant="warning"
                  title="Email was not queued"
                  message="The account is active, but the welcome email could not be queued. Ask a Super Admin to issue a password reset if the user needs credentials."
                />
              )}
          </motion.div>
        ) : (
          <motion.div
            key="cm-form"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_SLEEK }}
            className="space-y-4"
          >
            {apiError && (
              <AlertBanner
                variant="error"
                title={
                  mode === "create"
                    ? "Could not create account"
                    : "Could not save changes"
                }
                message={apiError.message}
                requestId={apiError.status >= 500 ? apiError.requestId : null}
              />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                required
                placeholder="Rohan Verma"
                value={fullName}
                error={errors.full_name}
                disabled={btnStatus !== "idle"}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearError("full_name");
                }}
              />

              <Input
                label="Mobile (optional)"
                type="tel"
                placeholder="+91 98765 43210"
                value={phone}
                error={errors.phone}
                disabled={btnStatus !== "idle"}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearError("phone");
                }}
              />
            </div>

            <Input
              label="Work email"
              type="email"
              required={mode === "create"}
              placeholder="rohan.verma@iidrc.org"
              value={email}
              error={errors.email}
              disabled={btnStatus !== "idle" || mode === "edit"}
              hint={
                mode === "edit"
                  ? "Email cannot be edited from this screen."
                  : undefined
              }
              onChange={(e) => {
                setEmail(e.target.value);
                clearError("email");
              }}
            />

            {mode === "edit" && (
              <div className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-4">
                <div>
                  <label
                    htmlFor="cm-status-select"
                    className="mb-1.5 block text-xs font-medium text-ink"
                  >
                    Account status
                  </label>
                  <select
                    id="cm-status-select"
                    value={accountStatus}
                    disabled={btnStatus !== "idle"}
                    onChange={(e) =>
                      setAccountStatus(e.target.value as UserStatus)
                    }
                    className="h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-ink outline-none transition focus:border-gold focus:ring-3 focus:ring-gold/15"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <AnimatePresence initial={false}>
                  {isLeavingActive && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: EASE_SLEEK }}
                      className="overflow-hidden"
                    >
                      <AlertBanner
                        variant="warning"
                        title="Sessions will be signed out"
                        message={
                          initial && initial.total_active > 0
                            ? `Moving off Active signs this manager out everywhere. Their ${initial.total_active} active case${initial.total_active === 1 ? "" : "s"} will need manual reassignment.`
                            : "Moving off Active immediately revokes all active sign-in sessions."
                        }
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label
                    htmlFor="cm-update-reason"
                    className="mb-1.5 block text-xs font-medium text-ink"
                  >
                    Update note (optional)
                  </label>
                  <textarea
                    id="cm-update-reason"
                    rows={2}
                    maxLength={1000}
                    value={reason}
                    disabled={btnStatus !== "idle"}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Recorded in the audit log (e.g., Adjusted caseload cap)"
                    className="w-full resize-none rounded-xl border border-border bg-surface px-3.5 py-2 text-xs text-ink placeholder:text-ink-muted/55 outline-none focus:border-gold focus:ring-3 focus:ring-gold/15"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Department (optional)"
                placeholder="NBFC Operations"
                value={department}
                disabled={btnStatus !== "idle"}
                onChange={(e) => setDepartment(e.target.value)}
              />

              <Input
                label="Designation (optional)"
                placeholder="Senior Case Manager"
                value={designation}
                disabled={btnStatus !== "idle"}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <Input
                label="Max active cases"
                type="number"
                required
                min={1}
                max={1000}
                value={maxActiveCases}
                error={errors.max_active_cases}
                disabled={btnStatus !== "idle"}
                hint="Capacity benchmark (1–1,000)."
                onChange={(e) => {
                  setMaxActiveCases(e.target.value);
                  clearError("max_active_cases");
                }}
              />

              <div className="rounded-xl border border-border bg-canvas/70 px-3.5 py-3 sm:mt-6">
                <Checkbox
                  checked={isAvailable}
                  disabled={btnStatus !== "idle"}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  label="Available for new cases"
                  description="Shows as open in team assignment views."
                />
              </div>
            </div>

            <SpecializationChips
              value={specializations}
              onChange={setSpecializations}
              disabled={btnStatus !== "idle"}
            />

            {mode === "create" && (
              <div className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-4">
                <Checkbox
                  checked={useCustomPassword}
                  disabled={btnStatus !== "idle"}
                  onChange={(e) => {
                    setUseCustomPassword(e.target.checked);
                    if (!e.target.checked) {
                      setPassword("");
                      clearError("password");
                    }
                  }}
                  label="Set a custom temporary password"
                  description="Leave unchecked to auto-generate a secure 14-character password."
                />

                <AnimatePresence initial={false}>
                  {useCustomPassword && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: EASE_SLEEK }}
                      className="space-y-2.5 overflow-hidden pt-1"
                    >
                      <Input
                        label="Initial password"
                        type="password"
                        required
                        autoComplete="new-password"
                        placeholder="Create a strong temporary password"
                        value={password}
                        error={errors.password}
                        disabled={btnStatus !== "idle"}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearError("password");
                        }}
                      />
                      <PasswordStrength value={password} compact />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div>
              <label
                htmlFor="cm-notes"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Internal notes (optional)
              </label>
              <textarea
                id="cm-notes"
                rows={3}
                maxLength={2000}
                value={notes}
                disabled={btnStatus !== "idle"}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Shift notes, language fluency, or portfolio focus..."
                className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/55 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}