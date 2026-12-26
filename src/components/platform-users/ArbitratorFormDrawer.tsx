"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  KeyRound,
  Scale,
  Tags,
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
import { useInvalidatePlatformUsers } from "@/hooks/usePlatformUsers";
import { platformUsersApi } from "@/lib/api/platformUsers";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { PHONE_REGEX } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { getInitials } from "@/lib/navigation";
import {
  ARBITRATOR_EXPERTISE_PRESETS,
  ARBITRATOR_LANGUAGE_PRESETS,
  EMAIL_PATTERN,
  EMPANELMENT_STATUS_OPTIONS,
  sameStringList,
} from "@/lib/platformUsers";
import { cn } from "@/lib/utils";
import { passwordSchema } from "@/lib/validators";
import type {
  ArbitratorCreateRequest,
  ArbitratorCreateResponse,
  ArbitratorDetailResponse,
  ArbitratorUpdateRequest,
  EmpanelmentStatus,
} from "@/types/platformUsers";
import { ChipListInput } from "./ChipListInput";
import { EmpanelmentBadge } from "./EmpanelmentBadge";

const SELECT_CLASS =
  "h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none transition-all duration-200 hover:border-ink/25 focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:cursor-not-allowed disabled:opacity-60";

const CAPACITY_PRESETS = [15, 30, 50, 75] as const;

function SectionHeading({
  icon: Icon,
  title,
}: {
  icon: typeof UserRound;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-border/80 pb-2">
      <Icon strokeWidth={1.65} className="h-3.5 w-3.5 text-gold-hover" />
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        {title}
      </h3>
    </div>
  );
}

function CopyValueButton({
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

export interface ArbitratorFormDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initial?: ArbitratorDetailResponse | null;
  onClose: () => void;
  onSaved?: (arb: ArbitratorDetailResponse) => void;
}

export function ArbitratorFormDrawer({
  open,
  mode,
  initial = null,
  onClose,
  onSaved,
}: ArbitratorFormDrawerProps) {
  const statusId = useId();
  const bioId = useId();
  const { invalidateArbitrators } = useInvalidatePlatformUsers();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [qualification, setQualification] = useState("");
  const [barCouncilNo, setBarCouncilNo] = useState("");
  const [yearsExp, setYearsExp] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [expertiseTags, setExpertiseTags] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>(["English"]);
  const [empanelmentStatus, setEmpanelmentStatus] =
    useState<EmpanelmentStatus>("ACTIVE");
  const [maxActiveCases, setMaxActiveCases] = useState("30");
  const [isActive, setIsActive] = useState(true);
  const [bio, setBio] = useState("");

  const [useCustomPassword, setUseCustomPassword] = useState(false);
  const [password, setPassword] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [createdReceipt, setCreatedReceipt] =
    useState<ArbitratorCreateResponse | null>(null);

  useEffect(() => {
    if (!open) return;

    setErrors({});
    setApiError(null);
    setBtnStatus("idle");
    setCreatedReceipt(null);
    setUseCustomPassword(false);
    setPassword("");

    if (mode === "edit" && initial) {
      setFullName(initial.full_name);
      setEmail(initial.email ?? "");
      setPhone(initial.phone ?? "");
      setQualification(initial.qualification ?? "");
      setBarCouncilNo(initial.bar_council_no ?? "");
      setYearsExp(
        initial.years_experience !== null && initial.years_experience !== undefined
          ? String(initial.years_experience)
          : ""
      );
      setCity(initial.city ?? "");
      setStateName(initial.state ?? "");
      setExpertiseTags(initial.expertise_tags ?? []);
      setLanguages(initial.languages?.length ? initial.languages : ["English"]);
      setEmpanelmentStatus(initial.empanelment_status ?? "ACTIVE");
      setMaxActiveCases(String(initial.max_active_cases ?? 30));
      setIsActive(initial.is_active ?? true);
      setBio(initial.bio ?? "");
    } else {
      setFullName("");
      setEmail("");
      setPhone("");
      setQualification("");
      setBarCouncilNo("");
      setYearsExp("");
      setCity("");
      setStateName("");
      setExpertiseTags([]);
      setLanguages(["English"]);
      setEmpanelmentStatus("ACTIVE");
      setMaxActiveCases("30");
      setIsActive(true);
      setBio("");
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

    if (fullName.trim().length < 2) {
      errs.full_name = "Enter full name (at least 2 characters).";
    }
    if (mode === "create") {
      if (!EMAIL_PATTERN.test(email.trim())) {
        errs.email = "Enter a valid email address.";
      }
      if (useCustomPassword) {
        const pwCheck = passwordSchema.safeParse(password);
        if (!pwCheck.success) {
          errs.password = pwCheck.error.issues[0]?.message ?? "Invalid password.";
        }
      }
    }
    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      errs.phone = "Enter a valid phone number.";
    }
    if (yearsExp.trim() !== "") {
      const yrs = Number(yearsExp);
      if (!Number.isInteger(yrs) || yrs < 0 || yrs > 70) {
        errs.years_experience = "Enter a whole number between 0 and 70.";
      }
    }
    const cap = Number(maxActiveCases);
    if (!Number.isInteger(cap) || cap < 1 || cap > 500) {
      errs.max_active_cases = "Enter a whole number between 1 and 500.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;

    setApiError(null);
    setBtnStatus("loading");

    try {
      const parsedYears = yearsExp.trim() !== "" ? Number(yearsExp) : null;
      const cap = Number(maxActiveCases);
      const cleanLangs = languages.length > 0 ? languages : ["English"];

      if (mode === "create") {
        const payload: ArbitratorCreateRequest = {
          email: email.trim().toLowerCase(),
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          expertise_tags: expertiseTags,
          qualification: qualification.trim() || null,
          bar_council_no: barCouncilNo.trim() || null,
          years_experience: parsedYears,
          city: city.trim() || null,
          state: stateName.trim() || null,
          languages: cleanLangs,
          bio: bio.trim() || null,
          empanelment_status: empanelmentStatus,
          max_active_cases: cap,
        };
        if (useCustomPassword && password.length > 0) {
          payload.password = password;
        }

        const res = await platformUsersApi.createArbitrator(payload);
        invalidateArbitrators(res.user_id);
        setBtnStatus("idle");
        setCreatedReceipt(res);
        onSaved?.(res);
        toast.success(`Empanelled ${res.full_name} (${res.staff_code ?? "ARB"}).`);
        return;
      }

      if (!initial) return;

      const patch: ArbitratorUpdateRequest = {};
      if (fullName.trim() !== initial.full_name) patch.full_name = fullName.trim();
      if ((phone.trim() || null) !== (initial.phone || null)) {
        patch.phone = phone.trim() || null;
      }
      if (!sameStringList(expertiseTags, initial.expertise_tags ?? [])) {
        patch.expertise_tags = expertiseTags;
      }
      if ((qualification.trim() || null) !== (initial.qualification || null)) {
        patch.qualification = qualification.trim() || null;
      }
      if ((barCouncilNo.trim() || null) !== (initial.bar_council_no || null)) {
        patch.bar_council_no = barCouncilNo.trim() || null;
      }
      if (parsedYears !== (initial.years_experience ?? null)) {
        patch.years_experience = parsedYears;
      }
      if ((city.trim() || null) !== (initial.city || null)) {
        patch.city = city.trim() || null;
      }
      if ((stateName.trim() || null) !== (initial.state || null)) {
        patch.state = stateName.trim() || null;
      }
      if (!sameStringList(cleanLangs, initial.languages ?? [])) {
        patch.languages = cleanLangs;
      }
      if ((bio.trim() || null) !== (initial.bio || null)) {
        patch.bio = bio.trim() || null;
      }
      if (empanelmentStatus !== initial.empanelment_status) {
        patch.empanelment_status = empanelmentStatus;
      }
      if (cap !== initial.max_active_cases) patch.max_active_cases = cap;
      if (isActive !== initial.is_active) patch.is_active = isActive;

      if (Object.keys(patch).length === 0) {
        setBtnStatus("idle");
        toast.info("No changes to save.");
        onClose();
        return;
      }

      const updated = await platformUsersApi.updateArbitrator(
        initial.user_id,
        patch
      );
      invalidateArbitrators(initial.user_id);
      setBtnStatus("success");
      onSaved?.(updated);
      toast.success("Arbitrator profile updated.");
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

  const allReceiptText = createdReceipt
    ? [
        `Name: ${createdReceipt.full_name}`,
        createdReceipt.staff_code ? `Panel ID: ${createdReceipt.staff_code}` : null,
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
          ? "Arbitrator empanelled"
          : mode === "create"
            ? "Empanel arbitrator"
            : "Edit arbitrator"
      }
      subtitle={
        createdReceipt
          ? "Account is ready. A personal password must be set on first sign-in."
          : mode === "create"
            ? "Creates a neutral panel account with an automatic IIDRC-ARB ID."
            : "Update credentials, expertise tags, and empanelment status."
      }
      footer={
        createdReceipt ? (
          <>
            <Link href={`/platform-users/arbitrators/${createdReceipt.user_id}`}>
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
              loadingText={mode === "create" ? "Empanelling…" : "Saving…"}
              successText={mode === "create" ? "Empanelled" : "Saved"}
              onClick={() => void handleSubmit()}
            >
              {mode === "create" ? "Empanel arbitrator" : "Save changes"}
            </Button>
          </>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {createdReceipt ? (
          <motion.div
            key="arb-receipt"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_SLEEK }}
            className="space-y-5"
          >
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 strokeWidth={1.75} className="h-4.5 w-4.5" />
              </div>
              <div className="text-xs leading-relaxed text-emerald-950">
                <p className="font-semibold">{createdReceipt.message}</p>
                <p className="mt-0.5 text-emerald-900/80">
                  A password update is required on first sign-in.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Sign-in details
                </span>
                <CopyValueButton
                  value={allReceiptText}
                  label="Copy all sign-in details"
                  text="Copy all"
                />
              </div>

              <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-canvas/60 text-xs">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-[10.5px] font-medium text-ink-muted">
                      Panel ID
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-ink">
                      {createdReceipt.staff_code ?? "—"}
                    </p>
                  </div>
                  {createdReceipt.staff_code && (
                    <CopyValueButton
                      value={createdReceipt.staff_code}
                      label="Copy panel ID"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-medium text-ink-muted">
                      Email
                    </p>
                    <p className="mt-0.5 truncate font-medium text-ink">
                      {createdReceipt.email ?? "—"}
                    </p>
                  </div>
                  {createdReceipt.email && (
                    <CopyValueButton
                      value={createdReceipt.email}
                      label="Copy email"
                    />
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
                    <CopyValueButton
                      value={createdReceipt.debug_temporary_password}
                      label="Copy temporary password"
                    />
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="arb-form"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: EASE_SLEEK }}
            className="space-y-6"
          >
            {apiError && (
              <AlertBanner
                variant="error"
                title={
                  mode === "create"
                    ? "Could not empanel arbitrator"
                    : "Could not save changes"
                }
                message={apiError.message}
                requestId={apiError.status >= 500 ? apiError.requestId : null}
              />
            )}

            {mode === "edit" && initial && (
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-canvas/70 px-4 py-3">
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
                <EmpanelmentBadge status={initial.empanelment_status} />
              </div>
            )}

            {/* Section 1: Identity & Contact */}
            <section className="space-y-4">
              <SectionHeading icon={UserRound} title="Identity & contact" />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Full name"
                  required
                  placeholder="Hon. Justice A. K. Rao (Retd.)"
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
                label="Email"
                type="email"
                required={mode === "create"}
                placeholder="ak.rao@panel.iidrc.org"
                value={email}
                error={errors.email}
                disabled={btnStatus !== "idle" || mode === "edit"}
                hint={
                  mode === "edit"
                    ? "Email cannot be changed from this drawer."
                    : undefined
                }
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
              />
            </section>

            {/* Section 2: Panel & Capacity */}
            <section className="space-y-4">
              <SectionHeading icon={Scale} title="Panel & capacity" />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor={statusId}
                      className="text-xs font-medium text-ink"
                    >
                      Empanelment status
                    </label>
                    <EmpanelmentBadge status={empanelmentStatus} />
                  </div>
                  <select
                    id={statusId}
                    value={empanelmentStatus}
                    disabled={btnStatus !== "idle"}
                    onChange={(e) =>
                      setEmpanelmentStatus(e.target.value as EmpanelmentStatus)
                    }
                    className={SELECT_CLASS}
                  >
                    {EMPANELMENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Input
                    label="Max active cases"
                    type="number"
                    required
                    min={1}
                    max={500}
                    value={maxActiveCases}
                    error={errors.max_active_cases}
                    disabled={btnStatus !== "idle"}
                    onChange={(e) => {
                      setMaxActiveCases(e.target.value);
                      clearError("max_active_cases");
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {CAPACITY_PRESETS.map((preset) => {
                      const active = Number(maxActiveCases) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={btnStatus !== "idle"}
                          onClick={() => {
                            setMaxActiveCases(String(preset));
                            clearError("max_active_cases");
                          }}
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium tabular-nums transition-colors cursor-pointer",
                            active
                              ? "border-gold/50 bg-gold-soft text-ink"
                              : "border-border bg-surface text-ink-muted hover:border-ink/25 hover:text-ink"
                          )}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {mode === "create" && empanelmentStatus !== "ACTIVE" && (
                <p className="text-[11px] text-ink-muted">
                  The panel profile starts active on creation; you can toggle
                  listing availability anytime from the profile page.
                </p>
              )}

              {mode === "edit" && (
                <div className="rounded-xl border border-border bg-canvas/70 px-3.5 py-3">
                  <Checkbox
                    checked={isActive}
                    disabled={btnStatus !== "idle"}
                    onChange={(e) => setIsActive(e.target.checked)}
                    label="Available on active panel"
                    description="Updating empanelment status or panel visibility does not sign out an existing login session."
                  />
                </div>
              )}
            </section>

            {/* Section 3: Credentials & Location */}
            <section className="space-y-4">
              <SectionHeading icon={Award} title="Credentials & location" />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Qualification"
                  placeholder="LL.M., FCIArb"
                  value={qualification}
                  disabled={btnStatus !== "idle"}
                  onChange={(e) => setQualification(e.target.value)}
                />
                <Input
                  label="Bar Council No."
                  placeholder="D/1234/1998"
                  value={barCouncilNo}
                  disabled={btnStatus !== "idle"}
                  className="font-mono text-xs"
                  onChange={(e) => setBarCouncilNo(e.target.value)}
                />
                <Input
                  label="Years experience"
                  type="number"
                  min={0}
                  max={70}
                  placeholder="22"
                  value={yearsExp}
                  error={errors.years_experience}
                  disabled={btnStatus !== "idle"}
                  onChange={(e) => {
                    setYearsExp(e.target.value);
                    clearError("years_experience");
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              </div>
            </section>

            {/* Section 4: Expertise & Languages */}
            <section className="space-y-4">
              <SectionHeading icon={Tags} title="Expertise & languages" />

              <ChipListInput
                label="Expertise tags"
                value={expertiseTags}
                onChange={setExpertiseTags}
                presets={ARBITRATOR_EXPERTISE_PRESETS}
                maxItems={25}
                placeholder="Add expertise tag (press Enter)"
                hint="Exact tags keep panel matching and filtering consistent."
                disabled={btnStatus !== "idle"}
              />

              <ChipListInput
                label="Languages"
                value={languages}
                onChange={setLanguages}
                presets={ARBITRATOR_LANGUAGE_PRESETS}
                maxItems={15}
                placeholder="Add language (press Enter)"
                disabled={btnStatus !== "idle"}
              />
            </section>

            {/* Section 5: Sign-in Credentials (Create Only) */}
            {mode === "create" && (
              <section className="space-y-4">
                <SectionHeading icon={KeyRound} title="Sign-in credentials" />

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
              </section>
            )}

            {/* Section 6: Bio */}
            <section className="space-y-3">
              <SectionHeading icon={FileText} title="Biography" />

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor={bioId} className="font-medium text-ink">
                    Bio (optional)
                  </label>
                  <span className="tabular-nums text-[10.5px] text-ink-muted">
                    {bio.length} / 3000
                  </span>
                </div>
                <textarea
                  id={bioId}
                  rows={3}
                  maxLength={3000}
                  value={bio}
                  disabled={btnStatus !== "idle"}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Brief judicial, commercial, or financial dispute experience…"
                  className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15 disabled:opacity-60"
                />
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}