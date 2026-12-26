"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Checkbox,
  Input,
  PasswordStrength,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { useInvalidatePlatformUsers } from "@/hooks/usePlatformUsers";
import { apiClient } from "@/lib/api/client";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { platformUsersApi } from "@/lib/api/platformUsers";
import { isValidUuid, PHONE_REGEX } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { getInitials } from "@/lib/navigation";
import { EMAIL_PATTERN } from "@/lib/platformUsers";
import { cn } from "@/lib/utils";
import { passwordSchema } from "@/lib/validators";
import { useAuthStore } from "@/stores/authStore";
import type {
  ClaimantOrgUserAttachResponse,
  ClientOrgRole,
} from "@/types/platformUsers";

type AttachMode = "provision" | "link";

interface ClaimantCandidate {
  id: string;
  full_name: string;
  email: string | null;
  staff_code?: string | null;
  status?: string;
  claimant_org_id?: string | null;
}

const CLIENT_ORG_ROLE_OPTIONS: Array<{
  value: ClientOrgRole;
  label: string;
  description: string;
}> = [
  {
    value: "CLIENT_ADMIN",
    label: "Org Admin",
    description: "View team, submit bulk requests, and message staff.",
  },
  {
    value: "CLIENT_OPERATOR",
    label: "Operator",
    description: "File cases, submit bulk requests, and message staff.",
  },
  {
    value: "CLIENT_VIEWER",
    label: "Viewer",
    description: "Read-only access to cases, vault files, and threads.",
  },
];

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
  const canBrowseUsers = useAuthStore((s) => s.hasPermission("iam:users:read"));

  const [mode, setMode] = useState<AttachMode>("provision");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [clientOrgRole, setClientOrgRole] =
    useState<ClientOrgRole>("CLIENT_ADMIN");
  const [useCustomPassword, setUseCustomPassword] = useState(false);
  const [password, setPassword] = useState("");

  // Link-existing state
  const [manualMode, setManualMode] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [existingUserId, setExistingUserId] = useState("");
  const [selectedUser, setSelectedUser] = useState<ClaimantCandidate | null>(
    null
  );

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
    setManualMode(!canBrowseUsers);
    setUserSearch("");
    setDebouncedSearch("");
    setExistingUserId("");
    setSelectedUser(null);
    setErrors({});
    setApiError(null);
    setBtnStatus("idle");
    setReceipt(null);
  }, [open, canBrowseUsers]);

  useEffect(() => {
    if (!open || mode !== "link" || manualMode || !canBrowseUsers) return;
    const t = setTimeout(() => setDebouncedSearch(userSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [userSearch, open, mode, manualMode, canBrowseUsers]);

  const candidatesQuery = useQuery({
    queryKey: ["admin-users", "claimant-candidates", debouncedSearch],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        items: ClaimantCandidate[];
        total: number;
      }>("/admin/users", {
        params: {
          role_code: "CLAIMANT",
          search: debouncedSearch || undefined,
          limit: 50,
          offset: 0,
        },
      });
      return data;
    },
    enabled: open && mode === "link" && canBrowseUsers && !manualMode,
  });

  const candidates = candidatesQuery.data?.items ?? [];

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
        errs.existing_user_id = manualMode
          ? "Please enter a valid claimant account ID."
          : "Please select a claimant account from the list.";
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

  const receiptRoleLabel =
    CLIENT_ORG_ROLE_OPTIONS.find(
      (o) => o.value === (receipt?.client_org_role ?? clientOrgRole)
    )?.label ??
    receipt?.client_org_role ??
    clientOrgRole;

  const allReceiptText = receipt
    ? [
        `Organization: ${orgName}`,
        `Name: ${receipt.full_name}`,
        receipt.staff_code ? `Claimant ID: ${receipt.staff_code}` : null,
        receipt.email ? `Email: ${receipt.email}` : null,
        `Role: ${receiptRoleLabel}`,
        receipt.debug_temporary_password
          ? `Temporary Password: ${receipt.debug_temporary_password}`
          : null,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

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
              disabled={mode === "link" && !existingUserId.trim()}
              loadingText={mode === "link" ? "Linking…" : "Creating…"}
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
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 strokeWidth={1.75} className="h-4.5 w-4.5" />
              </div>
              <div className="text-xs leading-relaxed text-emerald-950">
                <p className="font-semibold">{receipt.message}</p>
                <p className="mt-0.5 text-emerald-900/80">
                  They will be asked to choose a personal password on first sign-in.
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
                      Claimant ID
                    </p>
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
                    <p className="text-[10.5px] font-medium text-ink-muted">
                      Email
                    </p>
                    <p className="mt-0.5 truncate font-medium text-ink">
                      {receipt.email ?? "—"}
                    </p>
                  </div>
                  {receipt.email && (
                    <CopyValueButton value={receipt.email} label="Copy email" />
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-[10.5px] font-medium text-ink-muted">
                    Portal role
                  </span>
                  <Badge variant="gold" size="sm">
                    {receiptRoleLabel}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-[10.5px] font-medium text-ink-muted">
                    Welcome email
                  </span>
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
                      <p className="text-[10.5px] font-semibold text-gold-hover">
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
              className="grid grid-cols-2 rounded-full border border-border bg-canvas p-1 text-xs font-semibold"
            >
              {(
                [
                  { id: "provision", label: "Create new user" },
                  { id: "link", label: "Link existing user" },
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
                        className="absolute inset-0 rounded-full border border-gold/35 bg-surface shadow-xs"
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
              selectedUser && !manualMode ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">Selected user</span>
                    <button
                      type="button"
                      disabled={btnStatus !== "idle"}
                      onClick={() => {
                        setSelectedUser(null);
                        setExistingUserId("");
                      }}
                      className="text-xs font-medium text-gold-hover underline decoration-gold/50 underline-offset-4 hover:text-ink cursor-pointer"
                    >
                      Change user
                    </button>
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl border border-gold/45 bg-gold-soft/45 p-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111214] text-xs font-semibold text-white">
                      {getInitials(selectedUser.full_name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink">
                          {selectedUser.full_name}
                        </p>
                        {selectedUser.staff_code && (
                          <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                            {selectedUser.staff_code}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-ink-muted">
                        {selectedUser.email ?? "No email on file"}
                      </p>
                    </div>
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-white">
                      <UserCheck strokeWidth={2} className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              ) : !manualMode && canBrowseUsers ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">
                      Find claimant account <span className="text-gold">*</span>
                    </span>
                    {!candidatesQuery.isLoading && !candidatesQuery.error && (
                      <span className="tabular-nums text-[11px] text-ink-muted">
                        {candidatesQuery.data?.total ?? candidates.length} found
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <Search
                      strokeWidth={1.6}
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                    />
                    <input
                      type="text"
                      value={userSearch}
                      disabled={btnStatus !== "idle"}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search by name, email, or claimant ID…"
                      className="h-10 w-full rounded-xl border border-border bg-canvas pl-9 pr-8.5 text-xs font-medium text-ink placeholder:font-normal placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15"
                    />
                    {userSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserSearch("");
                          setDebouncedSearch("");
                        }}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
                      >
                        <X strokeWidth={1.75} className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div
                    data-lenis-prevent
                    className={cn(
                      "max-h-[220px] divide-y divide-border/80 overflow-y-auto rounded-xl border bg-canvas/40",
                      errors.existing_user_id
                        ? "border-red-300"
                        : "border-border"
                    )}
                  >
                    {candidatesQuery.isLoading ? (
                      <div className="space-y-2 p-3">
                        <Skeleton className="h-11 w-full rounded-lg" />
                        <Skeleton className="h-11 w-full rounded-lg" />
                      </div>
                    ) : candidatesQuery.error ? (
                      <div className="space-y-2 p-4 text-center text-xs text-ink-muted">
                        <p>Could not load user directory right now.</p>
                        <div className="flex items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => void candidatesQuery.refetch()}
                            className="inline-flex items-center gap-1 font-semibold text-ink underline underline-offset-4 hover:text-gold-hover cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Retry
                          </button>
                          <button
                            type="button"
                            onClick={() => setManualMode(true)}
                            className="font-medium text-ink-muted underline underline-offset-4 hover:text-ink cursor-pointer"
                          >
                            Enter ID manually
                          </button>
                        </div>
                      </div>
                    ) : candidates.length === 0 ? (
                      <div className="p-5 text-center text-xs text-ink-muted">
                        {debouncedSearch
                          ? `No claimant accounts match "${debouncedSearch}".`
                          : "No existing claimant accounts found."}
                      </div>
                    ) : (
                      candidates.map((u) => {
                        const alreadyLinked = Boolean(u.claimant_org_id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            disabled={alreadyLinked || btnStatus !== "idle"}
                            onClick={() => {
                              setSelectedUser(u);
                              setExistingUserId(u.id);
                              clearError("existing_user_id");
                            }}
                            className={cn(
                              "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors",
                              alreadyLinked
                                ? "cursor-not-allowed opacity-55"
                                : "cursor-pointer hover:bg-surface"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10px] font-semibold text-white">
                                {getInitials(u.full_name)}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-semibold text-ink">
                                    {u.full_name}
                                  </span>
                                  {u.staff_code && (
                                    <span className="font-mono text-[10px] text-ink-muted">
                                      {u.staff_code}
                                    </span>
                                  )}
                                </div>
                                <p className="truncate text-[11px] text-ink-muted">
                                  {u.email ?? "No email"}
                                </p>
                              </div>
                            </div>
                            {alreadyLinked ? (
                              <Badge variant="neutral" size="sm">
                                Linked
                              </Badge>
                            ) : (
                              <span className="h-4 w-4 shrink-0 rounded-full border border-border bg-surface" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>

                  {errors.existing_user_id && (
                    <p
                      role="alert"
                      className="text-[11px] font-medium text-red-600"
                    >
                      {errors.existing_user_id}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {!canBrowseUsers && (
                    <AlertBanner
                      variant="info"
                      message="Your role cannot browse the user directory. Paste the claimant's account ID below, or create a new user instead."
                    />
                  )}
                  {canBrowseUsers && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setManualMode(false)}
                        className="text-xs font-medium text-gold-hover underline decoration-gold/60 underline-offset-4 cursor-pointer"
                      >
                        Back to user search
                      </button>
                    </div>
                  )}
                  <Input
                    label="Existing claimant account ID"
                    required
                    placeholder="Paste claimant account ID"
                    value={existingUserId}
                    error={errors.existing_user_id}
                    disabled={btnStatus !== "idle"}
                    hint="Only standalone claimant accounts not linked to another organization can be attached."
                    className="font-mono text-xs"
                    onChange={(e) => {
                      setExistingUserId(e.target.value);
                      clearError("existing_user_id");
                    }}
                  />
                </div>
              )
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

                {/* Tactile Role Cards */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-ink">
                    Portal role
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {CLIENT_ORG_ROLE_OPTIONS.map((opt) => {
                      const active = clientOrgRole === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={btnStatus !== "idle"}
                          onClick={() => setClientOrgRole(opt.value)}
                          className={cn(
                            "rounded-xl border p-3 text-left transition-all cursor-pointer disabled:opacity-60",
                            active
                              ? "border-gold bg-gold-soft/55 ring-2 ring-gold/15"
                              : "border-border bg-canvas/50 hover:border-ink/25 hover:bg-surface"
                          )}
                        >
                          <p className="text-xs font-semibold text-ink">
                            {opt.label}
                          </p>
                          <p className="mt-1 text-[10.5px] leading-snug text-ink-muted">
                            {opt.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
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