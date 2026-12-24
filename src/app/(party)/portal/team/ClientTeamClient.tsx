"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, ShieldAlert, Users } from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import { platformUsersApi } from "@/lib/api/platformUsers";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { getInitials } from "@/lib/navigation";
import { formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { ClientOrgRole, ClientTeamListResponse } from "@/types/platformUsers";

const ORG_ROLE_META: Record<
  ClientOrgRole,
  { label: string; variant: "dark" | "gold" | "neutral" }
> = {
  CLIENT_ADMIN: { label: "Org Admin", variant: "dark" },
  CLIENT_OPERATOR: { label: "Operator", variant: "gold" },
  CLIENT_VIEWER: { label: "Viewer", variant: "neutral" },
};

function OrgRoleBadge({ role }: { role: ClientOrgRole | null | undefined }) {
  if (!role) {
    return (
      <Badge variant="neutral" size="sm">
        Member
      </Badge>
    );
  }
  const meta = ORG_ROLE_META[role] ?? { label: role, variant: "neutral" as const };
  return (
    <Badge variant={meta.variant} size="sm">
      {meta.label}
    </Badge>
  );
}

export function ClientTeamClient() {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const hasPermission = useAuthStore((s) => s.hasPermission);

  const canReadTeam = hasPermission("client:team:read");

  const [data, setData] = useState<ClientTeamListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const loadTeam = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "refresh") {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const res = await platformUsersApi.listClientSelfTeam();
      setData(res);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated || !user) return;
    if (!canReadTeam) {
      setIsLoading(false);
      return;
    }
    void loadTeam("initial");
  }, [isHydrated, user, canReadTeam, loadTeam]);

  if (!isHydrated || !user) return null;

  if (!canReadTeam) {
    return (
      <div className="space-y-6">
        <Link
          href="/portal"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to portal</span>
        </Link>

        <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
            <ShieldAlert strokeWidth={1.5} className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-base font-semibold text-ink">
            Team directory restricted
          </h1>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
            Only your organisation&apos;s Client Admin can view team members,
            portal sub-roles, and sign-in activity.
          </p>
          <div className="mt-5">
            <Link href="/portal">
              <Button variant="secondary" size="sm">
                Return to portal
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const members = data?.items ?? [];
  const activeCount = members.filter((m) => m.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/portal"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>Back to portal</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[28px]">
              Organisation team
            </h1>
            {data?.org_code && (
              <Badge variant="gold">
                <span className="font-mono">{data.org_code}</span>
              </Badge>
            )}
          </div>

          <p className="mt-1 text-[13.5px] text-ink-muted">
            {data?.org_name
              ? `Accounts linked to ${data.org_name}. Role changes and new provisioning are managed by IIDRC.`
              : "Accounts linked to your claimant organisation."}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          disabled={isLoading || isRefreshing}
          onClick={() => void loadTeam("refresh")}
        >
          <RefreshCw
            strokeWidth={1.5}
            className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-gold-hover" : ""}`}
          />
          <span>Refresh</span>
        </Button>
      </section>

      {error && (
        <AlertBanner
          variant="error"
          title={
            error.code === "ORG_INACTIVE"
              ? "Organisation inactive"
              : "Could not load team"
          }
          message={error.message}
          requestId={error.status >= 500 ? error.requestId : null}
          action={
            <button
              type="button"
              onClick={() => void loadTeam("refresh")}
              className="font-medium underline decoration-gold underline-offset-4 cursor-pointer"
            >
              Retry
            </button>
          }
        />
      )}

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl border border-border" />
          <Skeleton className="h-72 w-full rounded-2xl border border-border" />
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                Total members
              </p>
              <p className="mt-2 text-2xl font-medium tabular-nums text-ink">
                {data?.total ?? members.length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                Active accounts
              </p>
              <p className="mt-2 text-2xl font-medium tabular-nums text-ink">
                {activeCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                Your access level
              </p>
              <div className="mt-2.5">
                <OrgRoleBadge role={user.client_org_role as ClientOrgRole | null} />
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
            <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2">
                <Users strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
                <h2 className="text-sm font-semibold text-ink">
                  Members ({members.length})
                </h2>
              </div>
              <span className="text-[11px] text-ink-muted">
                Read-only directory
              </span>
            </div>

            {members.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-ink">
                  No team members found
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Contact IIDRC support to provision additional organisation users.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                        <th className="px-5 py-3">Member</th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Portal role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Last sign-in</th>
                        <th className="px-5 py-3 text-right">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/80">
                      {members.map((member) => (
                        <tr
                          key={member.id}
                          className="transition-colors hover:bg-canvas/70"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10px] font-semibold text-[#F5F4F0]">
                                {getInitials(member.full_name)}
                              </span>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-ink">
                                    {member.full_name}
                                  </span>
                                  {member.staff_code && (
                                    <span className="rounded border border-border/80 bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                      {member.staff_code}
                                    </span>
                                  )}
                                </div>
                                {member.id === user.id && (
                                  <span className="text-[10px] font-medium text-gold-hover">
                                    You
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-ink-muted">
                            <p>{member.email ?? "—"}</p>
                            {member.phone && (
                              <p className="mt-0.5 tabular-nums text-[11px]">
                                {member.phone}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <OrgRoleBadge role={member.client_org_role} />
                          </td>
                          <td className="px-4 py-3.5">
                            <UserStatusBadge status={member.status} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                            {member.last_login_at
                              ? formatISTDate(member.last_login_at)
                              : "Never"}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right tabular-nums text-ink-muted">
                            {formatISTDate(member.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-border md:hidden">
                  {members.map((member) => (
                    <div key={member.id} className="space-y-2 px-4 py-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {member.full_name}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                            {member.staff_code ?? member.email ?? "—"}
                          </p>
                        </div>
                        <UserStatusBadge status={member.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <OrgRoleBadge role={member.client_org_role} />
                        {member.email && (
                          <span className="truncate text-xs text-ink-muted">
                            {member.email}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}