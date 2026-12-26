"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  KeyRound,
  UserRound,
} from "lucide-react";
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
import { getInitials } from "@/lib/navigation";
import { cn } from "@/lib/utils";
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
import { UserStatusBadge } from "./UserStatusBadge";

const STATUS_OPTIONS: Array<{ value: UserStatus; label: string }> = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "LOCKED", label: "Locked" },
  { value: "PENDING", label: "Pending" },
];

const CAPACITY_PRESETS = [25, 50, 75, 100] as const;

type EditableManager =
  | CaseManagerDetailResponse
  | (CaseManagerListItem & { notes?: string | null });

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

function SectionCard({
  icon: Icon,
  title,
  tag,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  tag?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(17,24,39,0.02)] sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/75 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-lg border border-gold/30 bg-gold-soft/75 text-gold-hover">
            <Icon strokeWidth={1.7} className="h-3.5 w-3.5" />
          </span>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink">
            {title}
          </h3>
        </div>
        {tag && (
          <span className="text-[10.5px] font-medium text-ink-muted">{tag}</span>
        )}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function CopyButton({
  value,
  label,
  text = "Copy",
}: {
  value: string;
  label: string;
  text?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label}
      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-[10.5px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
    >
      {copied ? (
        <Check strokeWidth={1.9} className="h-3 w-3 text-emerald-600" />
      ) : (
        <Copy strokeWidth={1.55} className="h-3 w-3" />
      )}
      <span>{copied ? "Copied" : text}</span>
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
  const formId = useId();
  const statusSelectId = useId();
  const reasonId = useId();
  const notesId = useId();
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

  const busy = btnStatus !== "idle";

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
    if (!phone.trim()) {
      errs.phone = "Mobile number is required.";
    } else if (!PHONE_REGEX.test(phone.trim())) {
      errs.phone = "Enter a valid phone number (e.g., +91 98765 43210).";
    }
    if (mode === "create") {
      if (!email.trim()) {
        errs.email = "Work email is required.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        errs.email = "Enter a valid work email address.";
      }
      if (useCustomPassword) {
        const pwCheck = passwordSchema.safeParse(password);
        if (!pwCheck.success) {
          errs.password = pwCheck.error.issues[0]?.message ?? "Invalid password.";
        }
      }
    }
    if (department.trim().length < 2) {
      errs.department = "Department is required.";
    }
    if (designation.trim().length < 2) {
      errs.designation = "Designation is required.";
    }

    const cap = Number(maxActiveCases);
    if (!maxActiveCases.trim() || !Number.isInteger(cap) || cap < 1 || cap > 1000) {
      errs.max_active_cases = "Enter a whole number between 1 and 1,000.";
    }

    if (isLeavingActive && reason.trim().length < 3) {
      errs.reason = "Provide a brief reason when moving off Active status.";
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error("Please review the highlighted required fields.");
      return false;
    }
    return true;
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
          phone: phone.trim(),
          department: department.trim(),
          designation: designation.trim(),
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
      if (phone.trim() !== (initial.phone || "")) {
        patch.phone = phone.trim();
      }
      if (department.trim() !== (initial.department || "")) {
        patch.department = department.trim();
      }
      if (designation.trim() !== (initial.designation || "")) {
        patch.designation = designation.trim();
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

  const allCredentialsText = createdReceipt
    ? [
        `Name: ${createdReceipt.full_name}`,
        createdReceipt.staff_code ? `Staff ID: ${createdReceipt.staff_code}` : null,
        createdReceipt.email ? `Email: ${createdReceipt.email}` : null,
        createdReceipt.debug_temporary_password
          ? `Temporary Password: ${createdReceipt.debug_temporary_password}`
          : null,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return (
    <Modal
      open={open}
      onClose={btnStatus === "loading" ? () => {} : onClose}
      variant="drawer"
      title={
        createdReceipt
          ? "Case Manager added"
          : mode === "create"
            ? "Add Case Manager"
            : "Edit Case Manager"
      }
      subtitle={
        createdReceipt
          ? "Account is ready. They will be asked to set a new password on first sign-in."
          : mode === "create"
            ? "Creates a staff account with an automatic IIDRC-CM ID. Fields marked * are required."
            : "Update coordinator details, capacity, or status. Fields marked * are required."
      }
      footer={
        createdReceipt ? (
          <>
            <Link href={`/case-managers/${createdReceipt.user_id}`}>
              <Button variant="secondary" size="sm" onClick={onClose}>
                <span>View profile</span>
                <ArrowRight strokeWidth={1.6} className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={btnStatus === "loading"}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={formId}
              size="sm"
              status={btnStatus}
              loadingText={mode === "create" ? "Creating…" : "Saving…"}
              successText={mode === "create" ? "Created" : "Saved"}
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
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 strokeWidth={1.75} className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 text-xs leading-relaxed text-emerald-950">
                <p className="font-semibold">{createdReceipt.message}</p>
                <p className="mt-0.5 text-emerald-900/80">
                  A password update is required the first time they sign in.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Sign-in details
                </span>
                <CopyButton
                  value={allCredentialsText}
                  label="Copy all sign-in details"
                  text="Copy all"
                />
              </div>

              <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-canvas/60 text-xs">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-[10.5px] font-medium text-ink-muted">
                      Staff ID
                    </p>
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
                    <p className="text-[10.5px] font-medium text-ink-muted">
                      Work email
                    </p>
                    <p className="mt-0.5 truncate font-medium text-ink">
                      {createdReceipt.email ?? "—"}
                    </p>
                  </div>
                  {createdReceipt.email && (
                    <CopyButton value={createdReceipt.email} label="Copy email" />
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-[10.5px] font-medium text-ink-muted">
                    Welcome email
                  </span>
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
                      <p className="text-[10.5px] font-semibold text-gold-hover">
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
          <motion.form
            id={formId}
            key="cm-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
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

            {/* Edit-mode identity strip */}
            {mode === "edit" && initial && (
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-canvas/75 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111214] text-xs font-semibold text-white">
                  {getInitials(initial.full_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {initial.full_name}
                  </p>
                  <p className="truncate font-mono text-[11px] text-ink-muted">
                    {initial.staff_code ?? initial.email}
                  </p>
                </div>
                <UserStatusBadge status={initial.status} />
              </div>
            )}

            {/* Section 1: Identity & Contact */}
            <SectionCard
              icon={UserRound}
              title="Identity & contact"
              tag="Required"
            >
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <Input
                  label="Full name"
                  required
                  placeholder="Rohan Verma"
                  value={fullName}
                  error={errors.full_name}
                  disabled={busy}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearError("full_name");
                  }}
                />

                <Input
                  label="Mobile"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phone}
                  error={errors.phone}
                  disabled={busy}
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
                disabled={busy || mode === "edit"}
                hint={mode === "edit" ? "Email cannot be changed." : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
              />
            </SectionCard>

            {/* Section 2: Role & Workload */}
            <SectionCard icon={Briefcase} title="Role & workload" tag="Required">
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <Input
                  label="Department"
                  required
                  placeholder="NBFC Operations"
                  value={department}
                  error={errors.department}
                  disabled={busy}
                  onChange={(e) => {
                    setDepartment(e.target.value);
                    clearError("department");
                  }}
                />

                <Input
                  label="Designation"
                  required
                  placeholder="Senior Case Manager"
                  value={designation}
                  error={errors.designation}
                  disabled={busy}
                  onChange={(e) => {
                    setDesignation(e.target.value);
                    clearError("designation");
                  }}
                />
              </div>

              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <div>
                  <Input
                    label="Max active cases"
                    type="number"
                    required
                    min={1}
                    max={1000}
                    value={maxActiveCases}
                    error={errors.max_active_cases}
                    disabled={busy}
                    onChange={(e) => {
                      setMaxActiveCases(e.target.value);
                      clearError("max_active_cases");
                    }}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10.5px] font-medium text-ink-muted">
                      Quick set:
                    </span>
                    {CAPACITY_PRESETS.map((preset) => {
                      const active = Number(maxActiveCases) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setMaxActiveCases(String(preset));
                            clearError("max_active_cases");
                          }}
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-60",
                            active
                              ? "border-gold/50 bg-gold-soft text-ink"
                              : "border-border bg-canvas text-ink-muted hover:border-ink/25 hover:text-ink"
                          )}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-ink">
                    Availability
                  </span>
                  <div className="flex h-11 items-center rounded-xl border border-border bg-canvas px-3.5 transition-colors hover:border-ink/25">
                    <Checkbox
                      checked={isAvailable}
                      disabled={busy}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                      label="Available for new cases"
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-ink-muted">
                    Visible in assignment pickers when enabled.
                  </p>
                </div>
              </div>

              <div className="border-t border-border/75 pt-4">
                <SpecializationChips
                  value={specializations}
                  onChange={setSpecializations}
                  disabled={busy}
                />
              </div>
            </SectionCard>

            {/* Section 3: Account Access / Status */}
            {mode === "edit" ? (
              <SectionCard icon={KeyRound} title="Account status">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor={statusSelectId}
                      className="text-xs font-medium text-ink"
                    >
                      Status
                    </label>
                    <UserStatusBadge status={accountStatus} />
                  </div>
                  <select
                    id={statusSelectId}
                    value={accountStatus}
                    disabled={busy}
                    onChange={(e) => {
                      setAccountStatus(e.target.value as UserStatus);
                      clearError("reason");
                    }}
                    className="h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none transition hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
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
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor={reasonId} className="font-medium text-ink">
                      Update note{" "}
                      {isLeavingActive ? (
                        <span className="text-gold">*</span>
                      ) : (
                        <span className="font-normal text-ink-muted">
                          (optional)
                        </span>
                      )}
                    </label>
                    <span className="tabular-nums text-[10px] text-ink-muted">
                      {reason.length} / 1000
                    </span>
                  </div>
                  <textarea
                    id={reasonId}
                    rows={2}
                    maxLength={1000}
                    value={reason}
                    disabled={busy}
                    onChange={(e) => {
                      setReason(e.target.value);
                      clearError("reason");
                    }}
                    placeholder="Recorded in the audit log (e.g., Adjusted caseload cap)"
                    className={cn(
                      "w-full resize-none rounded-xl border bg-canvas px-3.5 py-2 text-xs text-ink placeholder:text-ink-muted/60 outline-none transition focus:bg-surface focus:ring-3 disabled:opacity-60",
                      errors.reason
                        ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                        : "border-border focus:border-gold focus:ring-gold/15"
                    )}
                  />
                  {errors.reason && (
                    <p
                      role="alert"
                      className="pt-1.5 text-[11px] font-medium text-red-600"
                    >
                      {errors.reason}
                    </p>
                  )}
                </div>
              </SectionCard>
            ) : (
              <SectionCard
                icon={KeyRound}
                title="Sign-in credentials"
                tag="Optional"
              >
                <div className="rounded-xl border border-border bg-canvas/70 px-3.5 py-3">
                  <Checkbox
                    checked={useCustomPassword}
                    disabled={busy}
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
                </div>

                <AnimatePresence initial={false}>
                  {useCustomPassword && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: EASE_SLEEK }}
                      className="space-y-2.5 overflow-hidden"
                    >
                      <Input
                        label="Initial password"
                        type="password"
                        required
                        autoComplete="new-password"
                        placeholder="Create a strong temporary password"
                        value={password}
                        error={errors.password}
                        disabled={busy}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearError("password");
                        }}
                      />
                      <PasswordStrength value={password} compact />
                    </motion.div>
                  )}
                </AnimatePresence>
              </SectionCard>
            )}

            {/* Section 4: Internal Notes */}
            <SectionCard icon={FileText} title="Internal notes" tag="Optional">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor={notesId} className="font-medium text-ink">
                    Notes
                  </label>
                  <span className="tabular-nums text-[10px] text-ink-muted">
                    {notes.length} / 2000
                  </span>
                </div>
                <textarea
                  id={notesId}
                  rows={3}
                  maxLength={2000}
                  value={notes}
                  disabled={busy}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Shift notes, language fluency, or portfolio focus…"
                  className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
                />
              </div>
            </SectionCard>
          </motion.form>
        )}
      </AnimatePresence>
    </Modal>
  );
}