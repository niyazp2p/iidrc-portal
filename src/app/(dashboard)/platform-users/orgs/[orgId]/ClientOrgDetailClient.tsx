"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  Copy,
  FileSpreadsheet,
  Mail,
  Pencil,
  Phone,
  Unlink,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import { AttachClaimantUserModal } from "@/components/platform-users/AttachClaimantUserModal";
import { ClientOrgFormDrawer } from "@/components/platform-users/ClientOrgFormDrawer";
import { OrgTypeBadge } from "@/components/platform-users/OrgTypeBadge";
import {
  useClaimantOrgDetail,
  useInvalidatePlatformUsers,
} from "@/hooks/usePlatformUsers";
import { parseApiError } from "@/lib/api/errors";
import { platformUsersApi } from "@/lib/api/platformUsers";
import { getInitials } from "@/lib/navigation";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  ClientOrgRole,
  ClientOrgUserBrief,
} from "@/types/platformUsers";

const ORG_ROLE_OPTIONS: Array<{
  value: ClientOrgRole;
  label: string;
  variant: "dark" | "gold" | "neutral";
}> = [
  { value: "CLIENT_ADMIN", label: "Org Admin", variant: "dark" },
  { value: "CLIENT_OPERATOR", label: "Operator", variant: "gold" },
  { value: "CLIENT_VIEWER", label: "Viewer", variant: "neutral" },
];

function CopyChip({ value, label }: { value: string; label: string }) {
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
      timerRef.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label}
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-border bg-surface px-1.5 text-[10px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink cursor-pointer"
    >
      {copied ? (
        <Check strokeWidth={1.9} className="h-2.5 w-2.5 text-emerald-600" />
      ) : (
        <Copy strokeWidth={1.55} className="h-2.5 w-2.5" />
      )}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function OrgRoleBadge({ role }: { role: ClientOrgRole | null | undefined }) {
  const meta = ORG_ROLE_OPTIONS.find((o) => o.value === role);
  if (!meta) {
    return (
      <Badge variant="neutral" size="sm">
        Unassigned
      </Badge>
    );
  }
  return (
    <Badge variant={meta.variant} size="sm">
      {meta.label}
    </Badge>
  );
}

export function ClientOrgDetailClient({ orgId }: { orgId: string }) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const canManage = hasPermission("users:claimants:manage");
  const canReadAllCases = hasPermission("cases:read:all");
  const canReadImports = hasAnyPermission(
    "imports:batch:read",
    "imports:batch:confirm",
    "imports:batch:read:assigned"
  );

  const { invalidateOrgs } = useInvalidatePlatformUsers();

  const [editOpen, setEditOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [showTechId, setShowTechId] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmUnlinkId, setConfirmUnlinkId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: org,
    isLoading,
    error,
    refetch,
  } = useClaimantOrgDetail(orgId, canManage);

  useEffect(() => {
    if (!confirmUnlinkId) return;
    const t = setTimeout(() => setConfirmUnlinkId(null), 4000);
    return () => clearTimeout(t);
  }, [confirmUnlinkId]);

  async function handleRoleChange(
    user: ClientOrgUserBrief,
    nextRole: ClientOrgRole
  ) {
    if (user.client_org_role === nextRole) return;
    setBusyUserId(user.id);
    setActionError(null);
    try {
      const res = await platformUsersApi.updateClaimantOrgUser(orgId, user.id, {
        client_org_role: nextRole,
        reason: `Role updated to ${nextRole} from organisation detail view.`,
      });
      toast.success(res.message);
      invalidateOrgs(orgId);
      await refetch();
    } catch (err) {
      const parsed = parseApiError(err);
      setActionError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleStatus(user: ClientOrgUserBrief) {
    const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusyUserId(user.id);
    setActionError(null);
    try {
      const res = await platformUsersApi.updateClaimantOrgUser(orgId, user.id, {
        status: nextStatus,
        reason:
          nextStatus === "SUSPENDED"
            ? "Account suspended by registry admin."
            : "Account reactivated by registry admin.",
      });
      toast.success(res.message);
      invalidateOrgs(orgId);
      await refetch();
    } catch (err) {
      const parsed = parseApiError(err);
      setActionError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleUnlinkUser(user: ClientOrgUserBrief) {
    if (confirmUnlinkId !== user.id) {
      setConfirmUnlinkId(user.id);
      return;
    }
    setConfirmUnlinkId(null);
    setBusyUserId(user.id);
    setActionError(null);
    try {
      const res = await platformUsersApi.updateClaimantOrgUser(orgId, user.id, {
        unlink: true,
        reason: "Unlinked from organisation by registry admin.",
      });
      toast.success(res.message);
      invalidateOrgs(orgId);
      await refetch();
    } catch (err) {
      const parsed = parseApiError(err);
      setActionError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setBusyUserId(null);
    }
  }

  if (!canManage) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don&apos;t have permission to view claimant organizations.
        </p>
        <Link href="/dashboard" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to overview
          </Button>
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-44 w-full rounded-2xl border border-border" />
        <Skeleton className="h-64 w-full rounded-2xl border border-border" />
      </div>
    );
  }

  if (error || !org) {
    const apiErr = error ? parseApiError(error) : null;
    return (
      <div className="space-y-4">
        <Link
          href="/platform-users?tab=orgs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to organizations</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Organization unavailable"
          message={apiErr?.message ?? "This organization could not be found."}
          requestId={apiErr && apiErr.status >= 500 ? apiErr.requestId : null}
          action={
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-semibold underline cursor-pointer"
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }

  const addressLine = [
    org.registered_address,
    org.city,
    org.state,
    org.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          href="/platform-users?tab=orgs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to organizations</span>
        </Link>

        {/* Organization Header */}
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="flex min-w-0 items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#111214] text-white">
                  <Building2 strokeWidth={1.6} className="h-5.5 w-5.5" />
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink">
                      {org.code}
                    </span>
                    <OrgTypeBadge orgType={org.org_type} />
                    <Badge
                      variant={org.is_active ? "success" : "neutral"}
                      size="sm"
                      dot
                    >
                      {org.is_active ? "Active" : "Inactive"}
                    </Badge>
                    {org.serial_prefix && (
                      <Badge variant="neutral" size="sm">
                        <span className="font-mono">
                          Prefix: {org.serial_prefix}
                        </span>
                      </Badge>
                    )}
                  </div>

                  <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">
                    {org.name}
                  </h1>

                  {addressLine && (
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {addressLine}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {canReadImports && (
                  <Link href="/imports">
                    <Button variant="secondary" size="sm">
                      <FileSpreadsheet
                        strokeWidth={1.6}
                        className="h-3.5 w-3.5 text-gold-hover"
                      />
                      <span>Bulk imports</span>
                    </Button>
                  </Link>
                )}
                {canReadAllCases && (
                  <Link href={`/cases?orgId=${org.id}`}>
                    <Button variant="secondary" size="sm">
                      <span>View cases ({org.case_count})</span>
                      <ArrowUpRight strokeWidth={1.6} className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                )}
                <Button size="sm" onClick={() => setEditOpen(true)}>
                  <Pencil strokeWidth={1.6} className="h-3.5 w-3.5" />
                  <span>Edit organization</span>
                </Button>
              </div>
            </div>

            {/* 4-Card KPI Strip */}
            <dl className="mt-6 grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-canvas/55 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Portal users
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {org.users.length}
                </dd>
              </div>
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Total cases
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {canReadAllCases ? (
                    <Link
                      href={`/cases?orgId=${org.id}`}
                      className="hover:text-gold-hover hover:underline"
                    >
                      {org.case_count.toLocaleString("en-IN")}
                    </Link>
                  ) : (
                    org.case_count.toLocaleString("en-IN")
                  )}
                </dd>
              </div>
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  MIS recipients
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {org.mis_recipient_emails.length}
                </dd>
              </div>
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Onboarded
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {formatISTDate(org.created_at)}
                </dd>
              </div>
            </dl>

            {/* Statutory & Contact Details */}
            <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-border/80 pt-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Organization code
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-mono font-semibold text-ink">
                  <span>{org.code}</span>
                  <CopyChip value={org.code} label="Copy organization code" />
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  GSTIN
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-mono font-medium text-ink">
                  <span>{org.gstin ?? "—"}</span>
                  {org.gstin && <CopyChip value={org.gstin} label="Copy GSTIN" />}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  PAN / CIN
                </dt>
                <dd className="mt-1 font-mono font-medium text-ink">
                  {[org.pan, org.cin].filter(Boolean).join(" · ") || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Primary contact
                </dt>
                <dd className="mt-1 font-semibold text-ink">
                  {org.primary_contact_name ?? "—"}
                </dd>
                <dd className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-ink-muted">
                  {org.primary_contact_email && (
                    <a
                      href={`mailto:${org.primary_contact_email}`}
                      className="inline-flex items-center gap-1 hover:text-ink"
                    >
                      <Mail className="h-3 w-3" />
                      <span>{org.primary_contact_email}</span>
                    </a>
                  )}
                  {org.primary_contact_phone && (
                    <a
                      href={`tel:${org.primary_contact_phone}`}
                      className="inline-flex items-center gap-1 tabular-nums hover:text-ink"
                    >
                      <Phone className="h-3 w-3" />
                      <span>{org.primary_contact_phone}</span>
                    </a>
                  )}
                </dd>
              </div>
            </dl>

            {/* MIS Emails */}
            <div className="mt-5 border-t border-border/80 pt-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                Weekly MIS report recipients
              </p>
              {org.mis_recipient_emails.length === 0 ? (
                <p className="mt-1 text-xs text-ink-muted">
                  No MIS recipients configured yet.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {org.mis_recipient_emails.map((em) => (
                    <Badge key={em} variant="neutral" size="sm">
                      {em}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Collapsible Technical Reference */}
            <div className="mt-4 rounded-xl border border-border bg-canvas/50">
              <button
                type="button"
                onClick={() => setShowTechId((v) => !v)}
                aria-expanded={showTechId}
                className="flex w-full items-center justify-between px-4 py-2 text-xs font-medium text-ink-muted transition-colors hover:text-ink cursor-pointer"
              >
                <span>Technical reference</span>
                <ChevronDown
                  strokeWidth={1.7}
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    showTechId && "rotate-180"
                  )}
                />
              </button>
              {showTechId && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 px-4 py-2 text-[11px]">
                  <span className="min-w-0 truncate font-mono text-ink-muted">
                    Organization ID: {org.id}
                  </span>
                  <CopyChip value={org.id} label="Copy organization ID" />
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {!org.is_active && (
        <AlertBanner
          variant="warning"
          title="Organization is inactive"
          message="Enable this organization before linking or creating new claimant portal users."
        />
      )}

      {actionError && (
        <AlertBanner
          variant="error"
          title="Member action failed"
          message={actionError}
          onDismiss={() => setActionError(null)}
        />
      )}

      {/* Claimant Users Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink">
              Claimant users ({org.users.length})
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Portal accounts authorized to file and view cases under {org.name}.
            </p>
          </div>

          <Button
            size="sm"
            disabled={!org.is_active}
            onClick={() => setAttachOpen(true)}
          >
            <UserPlus strokeWidth={1.65} className="h-3.5 w-3.5" />
            <span>Add user</span>
          </Button>
        </div>

        {org.users.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <Users strokeWidth={1.5} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              No claimant users linked yet
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Create a new claimant login or attach an existing self-registered
              user.
            </p>
            {org.is_active && (
              <div className="mt-5">
                <Button size="sm" onClick={() => setAttachOpen(true)}>
                  Add user
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div data-lenis-prevent className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-5 py-3">User</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Portal role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last sign-in</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {org.users.map((u) => {
                    const busy = busyUserId === u.id;
                    const confirmingUnlink = confirmUnlinkId === u.id;
                    return (
                      <tr
                        key={u.id}
                        className="transition-colors hover:bg-canvas/70"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10px] font-semibold text-white">
                              {getInitials(u.full_name)}
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-ink">
                                  {u.full_name}
                                </span>
                                {u.staff_code && (
                                  <span className="rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                    {u.staff_code}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[10.5px] text-ink-muted">
                                Joined {formatISTDate(u.created_at)}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-ink-muted">
                          <p>{u.email ?? "—"}</p>
                          {u.phone && (
                            <p className="mt-0.5 tabular-nums text-[11px]">
                              {u.phone}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Change portal role for ${u.full_name}`}
                            value={u.client_org_role ?? "CLIENT_VIEWER"}
                            disabled={busy}
                            onChange={(e) =>
                              void handleRoleChange(
                                u,
                                e.target.value as ClientOrgRole
                              )
                            }
                            className="h-8 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold disabled:opacity-60"
                          >
                            {ORG_ROLE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3.5">
                          <UserStatusBadge status={u.status} />
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                          {u.last_login_at
                            ? formatISTDate(u.last_login_at)
                            : "Never"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleStatus(u)}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink-muted transition-colors hover:border-gold/55 hover:text-ink disabled:opacity-50 cursor-pointer"
                            >
                              {u.status === "ACTIVE" ? (
                                <>
                                  <UserMinus strokeWidth={1.6} className="h-3.5 w-3.5" />
                                  <span>Suspend</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck strokeWidth={1.6} className="h-3.5 w-3.5" />
                                  <span>Activate</span>
                                </>
                              )}
                            </button>

                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleUnlinkUser(u)}
                                className={cn(
                                  "inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition-colors disabled:opacity-50 cursor-pointer",
                                  confirmingUnlink
                                    ? "border-red-600 bg-red-600 text-white hover:bg-red-700"
                                    : "border-border bg-surface text-red-700 hover:border-red-300 hover:bg-red-50"
                                )}
                              >
                                <Unlink strokeWidth={1.6} className="h-3.5 w-3.5" />
                                <span>
                                  {confirmingUnlink ? "Confirm" : "Unlink"}
                                </span>
                              </button>
                              {confirmingUnlink && (
                                <button
                                  type="button"
                                  aria-label="Cancel unlink"
                                  onClick={() => setConfirmUnlinkId(null)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink cursor-pointer"
                                >
                                  <X strokeWidth={1.75} className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-border md:hidden">
              {org.users.map((u) => {
                const busy = busyUserId === u.id;
                const confirmingUnlink = confirmUnlinkId === u.id;
                return (
                  <div key={u.id} className="space-y-3 px-4 py-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {u.full_name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                          {u.staff_code ?? u.email ?? "—"}
                        </p>
                      </div>
                      <UserStatusBadge status={u.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <OrgRoleBadge role={u.client_org_role} />
                      <select
                        aria-label={`Change portal role for ${u.full_name}`}
                        value={u.client_org_role ?? "CLIENT_VIEWER"}
                        disabled={busy}
                        onChange={(e) =>
                          void handleRoleChange(
                            u,
                            e.target.value as ClientOrgRole
                          )
                        }
                        className="h-8 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-ink"
                      >
                        {ORG_ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleStatus(u)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-[11px] font-medium text-ink-muted"
                      >
                        {u.status === "ACTIVE" ? "Suspend" : "Activate"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleUnlinkUser(u)}
                        className={cn(
                          "inline-flex h-8 items-center gap-1 rounded-lg border px-3 text-[11px] font-medium",
                          confirmingUnlink
                            ? "border-red-600 bg-red-600 text-white"
                            : "border-border bg-surface text-red-700"
                        )}
                      >
                        {confirmingUnlink ? "Confirm unlink" : "Unlink"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <ClientOrgFormDrawer
        open={editOpen}
        mode="edit"
        initial={org}
        onClose={() => setEditOpen(false)}
      />

      <AttachClaimantUserModal
        open={attachOpen}
        orgId={org.id}
        orgName={org.name}
        onClose={() => setAttachOpen(false)}
      />
    </div>
  );
}