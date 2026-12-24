"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, CheckCircle2, Copy } from "lucide-react";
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
import { isValidUuid, PHONE_REGEX } from "@/lib/cases";
import { EMAIL_PATTERN } from "@/lib/platformUsers";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { passwordSchema } from "@/lib/validators";
import type {
  ClaimantOrgUserAttachResponse,
  ClientOrgRole,
} from "@/types/platformUsers";

type AttachMode = "provision" | "link";

const CLIENT_ORG_ROLE_OPTIONS: Array<{
  value: ClientOrgRole;
  label: string;
  description: string;
}> = [
  {
    value: "CLIENT_ADMIN",
    label: "Org Admin",
    description: "Can view team, submit bulk requests, and message staff.",
  },
  {
    value: "CLIENT_OPERATOR",
    label: "Operator",
    description: "Can file cases, submit bulk requests, and message staff.",
  },
  {
    value: "CLIENT_VIEWER",
    label: "Viewer",
    description: "Read-only access to cases, vault documents, and threads.",
  },
];

function CopyValueButton({ value, label }: { value: string; label: string }) {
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

export function AttachClaimantUserModal({
  open,
  orgId,
  orgName,
  onClose,
}: {
  open: boolean;
  orgId: string;
  orgName: string;
  onClose: () => void;
}) {
  const { invalidateOrgs } = useInvalidatePlatformUsers();

  const [mode, setMode] = useState<AttachMode>("provision");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [clientOrgRole, setClientOrgRole] =
    useState<ClientOrgRole>("CLIENT_ADMIN");
  const [useCustomPassword, setUseCustomPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [existingUserId, setExistingUserId] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [receipt, setReceipt] =
    useState<ClaimantOrgUserAttachResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode("provision");
    setFullName("");
    setEmail("");
    setPhone("");
    setClientOrgRole("CLIENT_ADMIN");
    setUseCustomPassword(false);
    setPassword("");
    setExistingUserId("");
    setErrors({});
    setApiError(null);
    setBtnStatus("idle");
    setReceipt(null);
  }, [open]);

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

    if (mode === "link") {
      if (!isValidUuid(existingUserId)) {
        errs.existing_user_id = "Enter a valid CLAIMANT user UUID.";
      }
    } else {
      if (fullName.trim().length < 2) {
        errs.full_name = "Enter full name (at least 2 characters).";
      }
      if (!EMAIL_PATTERN.test(email.trim())) {
        errs.email = "Enter a valid work email address.";
      }
      if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
        errs.phone = "Enter a valid phone number.";
      }
      if (useCustomPassword) {
        const pwCheck = passwordSchema.safeParse(password);
        if (!pwCheck.success) {
          errs.password = pwCheck.error.issues[0]?.message ?? "Invalid password.";
        }
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;

    setApiError(null);
    setBtnStatus("loading");

    try {
      const res = await platformUsersApi.attachOrProvisionClaimantUser(
        orgId,
        mode === "link"
          ? { existing_user_id: existingUserId.trim() }
          : {
              email: email.trim().toLowerCase(),
              full_name: fullName.trim(),
              phone: phone.trim() || null,
              client_org_role: clientOrgRole,
              ...(useCustomPassword && password.length > 0
                ? { password }
                : {}),
            }
      );

      invalidateOrgs(orgId);
      setBtnStatus("idle");

      if (res.created_new) {
        setReceipt(res);
        toast.success(res.message);
      } else {
        toast.success(res.message);
        onClose();
      }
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
      if (
        parsed.code === "USER_NOT_FOUND" ||
        parsed.code === "INVALID_USER_ROLE" ||
        parsed.code === "USER_ALREADY_LINKED"
      ) {
        setErrors((prev) => ({ ...prev, existing_user_id: parsed.message }));
      }
    }
  }

  return (
    <Modal
      open={open}
      onClose={btnStatus === "loading" ? () => {} : onClose}
      title={receipt ? "Claimant user created" : "Add claimant user"}
      subtitle={
        receipt
          ? `Account bound to ${orgName}. The user must set a new password on first sign-in.`
          : `Create a new portal account or link an existing claimant user to ${orgName}.`
      }
      size="md"
      footer={
        receipt ? (
          <Button size="sm" onClick={onClose}>
            Done
          </Button>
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
              loadingText={mode === "link" ? "Linking..." : "Creating..."}
              onClick={() => void handleSubmit()}
            >
              {mode === "link" ? "Link account" : "Create account"}
            </Button>
          </>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {receipt ? (
          <motion.div
            key="attach-receipt"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_SLEEK }}
            className="space-y-4"
          >
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
              <CheckCircle2
                strokeWidth={1.6}
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
              />
              <div className="text-xs leading-relaxed text-emerald-950">
                <p className="font-semibold">{receipt.message}</p>
                <p className="mt-0.5 opacity-85">
                  They will be asked to choose a personal password on first sign-in.
                </p>
              </div>
            </div>

            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-canvas/55 text-xs">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-[11px] text-ink-muted">Claimant ID</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-ink">
                    {receipt.staff_code ?? "—"}
                  </p>
                </div>
                {receipt.staff_code && (
                  <CopyValueButton
                    value={receipt.staff_code}
                    label="Copy claimant ID"
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-ink-muted">Email</p>
                  <p className="mt-0.5 truncate font-medium text-ink">
                    {receipt.email ?? "—"}
                  </p>
                </div>
                {receipt.email && (
                  <CopyValueButton value={receipt.email} label="Copy email" />
                )}
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-[11px] text-ink-muted">Portal sub-role</span>
                <Badge variant="gold" size="sm">
                  {receipt.client_org_role ?? clientOrgRole}
                </Badge>
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-[11px] text-ink-muted">Welcome email</span>
                <Badge
                  variant={receipt.email_queued ? "success" : "warning"}
                  size="sm"
                  dot
                >
                  {receipt.email_queued ? "Queued" : "Not queued"}
                </Badge>
              </div>

              {receipt.debug_temporary_password && (
                <div className="flex items-center justify-between gap-3 bg-gold-soft/75 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-gold-hover">
                      Temporary password (demo mode)
                    </p>
                    <p className="mt-0.5 truncate font-mono text-sm font-semibold text-ink">
                      {receipt.debug_temporary_password}
                    </p>
                  </div>
                  <CopyValueButton
                    value={receipt.debug_temporary_password}
                    label="Copy temporary password"
                  />
                </div>
              )}
            </div>

            {!receipt.email_queued && !receipt.debug_temporary_password && (
              <AlertBanner
                variant="warning"
                title="Email was not queued"
                message="The account is active, though the welcome email could not be queued. Ask the user to request a reset link from the sign-in screen."
              />
            )}
          </motion.div>
        ) : (
          <motion.div
            key="attach-form"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: EASE_SLEEK }}
            className="space-y-4"
          >
            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Choose how to add user"
              className="grid grid-cols-2 rounded-full border border-border bg-canvas p-1 text-xs font-medium"
            >
              {(
                [
                  { id: "provision", label: "Create new user" },
                  { id: "link", label: "Link existing ID" },
                ] as const
              ).map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    disabled={btnStatus !== "idle"}
                    onClick={() => {
                      setMode(item.id);
                      setErrors({});
                      setApiError(null);
                    }}
                    className={cn(
                      "relative rounded-full py-2 transition-colors cursor-pointer",
                      active ? "text-ink" : "text-ink-muted hover:text-ink"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="attach-claimant-mode-pill"
                        transition={{ duration: 0.2, ease: EASE_SLEEK }}
                        className="absolute inset-0 rounded-full border border-gold/30 bg-surface shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {apiError && (
              <AlertBanner
                variant="error"
                title="Could not attach user"
                message={apiError.message}
                requestId={apiError.status >= 500 ? apiError.requestId : null}
              />
            )}

            {mode === "link" ? (
              <Input
                label="Existing user ID"
                required
                placeholder="Paste CLAIMANT account UUID (users.id)"
                value={existingUserId}
                error={errors.existing_user_id}
                disabled={btnStatus !== "idle"}
                hint="Only accounts holding the CLAIMANT role without another linked organization can be attached."
                className="font-mono text-xs"
                onChange={(e) => {
                  setExistingUserId(e.target.value);
                  clearError("existing_user_id");
                }}
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    required
                    placeholder="Priya Mehta"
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
                  required
                  placeholder="priya@acmefin.in"
                  value={email}
                  error={errors.email}
                  disabled={btnStatus !== "idle"}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearError("email");
                  }}
                />

                <div className="space-y-1.5">
                  <label
                    htmlFor="client-org-role-select"
                    className="block text-xs font-medium text-ink"
                  >
                    Portal sub-role
                  </label>
                  <select
                    id="client-org-role-select"
                    value={clientOrgRole}
                    disabled={btnStatus !== "idle"}
                    onChange={(e) =>
                      setClientOrgRole(e.target.value as ClientOrgRole)
                    }
                    className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-ink outline-none transition-colors focus:border-gold"
                  >
                    {CLIENT_ORG_ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} ({opt.value})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-ink-muted">
                    {
                      CLIENT_ORG_ROLE_OPTIONS.find(
                        (o) => o.value === clientOrgRole
                      )?.description
                    }
                  </p>
                </div>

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
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}