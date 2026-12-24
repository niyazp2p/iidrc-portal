"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  FileText,
  FolderKanban,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  Users,
} from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { platformUsersApi } from "@/lib/api/platformUsers";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { ROLE_LABELS } from "@/lib/navigation";
import { useAuthStore } from "@/stores/authStore";
import type { ClientOrgRole, ClientSelfOrgResponse } from "@/types/platformUsers";

const ORG_ROLE_LABELS: Record<ClientOrgRole, string> = {
  CLIENT_ADMIN: "Org Admin",
  CLIENT_OPERATOR: "Operator",
  CLIENT_VIEWER: "Viewer",
};

export function PortalClient() {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const getPrimaryRole = useAuthStore((s) => s.getPrimaryRole);
  const hasPermission = useAuthStore((s) => s.hasPermission);

  const [orgData, setOrgData] = useState<ClientSelfOrgResponse | null>(null);
  const [isLoadingOrg, setIsLoadingOrg] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [orgError, setOrgError] = useState<ApiError | null>(null);

  const isOrgClaimant =
    Boolean(user?.claimant_org_id) && hasPermission("client:org:read");
  const canReadTeam = hasPermission("client:team:read");
  const canAccessBulkRequests =
    hasPermission("imports:request:read:own") ||
    hasPermission("imports:request:create");

  const loadSelfOrg = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "refresh") setIsRefreshing(true);
    else setIsLoadingOrg(true);
    setOrgError(null);

    try {
      const res = await platformUsersApi.getClientSelfOrg();
      setOrgData(res);
    } catch (err) {
      setOrgError(parseApiError(err));
    } finally {
      setIsLoadingOrg(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated || !user) return;
    if (!isOrgClaimant) {
      setIsLoadingOrg(false);
      return;
    }
    void loadSelfOrg("initial");
  }, [isHydrated, user, isOrgClaimant, loadSelfOrg]);

  if (!isHydrated || !user) return null;

  const firstName = user.full_name.trim().split(/\s+/)[0] ?? user.full_name;
  const primaryRole = getPrimaryRole();
  const isBorrower = primaryRole === "RESPONDENT";
  const roleLabel = primaryRole ? ROLE_LABELS[primaryRole] : "Party";
  const effectiveOrgRole =
    orgData?.my_client_org_role ??
    (user.client_org_role as ClientOrgRole | null | undefined) ??
    null;

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[28px]">
            Hello, {firstName}.
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            {isBorrower
              ? "View your notices, case timeline, documents, and hearing links in one place."
              : isOrgClaimant
                ? "Manage your organisation's disputes, bulk intake requests, and registry contacts."
                : "File disputes, monitor case progress, and review shared documents online."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral" dot>
            {roleLabel}
          </Badge>
          {effectiveOrgRole && (
            <Badge variant="gold">{ORG_ROLE_LABELS[effectiveOrgRole]}</Badge>
          )}
          {isBorrower && user.loan_id && (
            <Badge variant="gold">
              <KeyRound strokeWidth={1.5} className="h-3 w-3" />
              <span className="font-mono">{user.loan_id}</span>
            </Badge>
          )}
          {isOrgClaimant && (
            <Button
              variant="secondary"
              size="sm"
              disabled={isLoadingOrg || isRefreshing}
              onClick={() => void loadSelfOrg("refresh")}
            >
              <RefreshCw
                strokeWidth={1.5}
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-gold-hover" : ""}`}
              />
              <span>Refresh</span>
            </Button>
          )}
        </div>
      </section>

      {orgError && (
        <AlertBanner
          variant="error"
          title={
            orgError.code === "ORG_INACTIVE"
              ? "Organisation inactive"
              : "Could not load organisation summary"
          }
          message={orgError.message}
          requestId={orgError.status >= 500 ? orgError.requestId : null}
          action={
            <button
              type="button"
              onClick={() => void loadSelfOrg("refresh")}
              className="font-medium underline decoration-gold underline-offset-4 cursor-pointer"
            >
              Retry
            </button>
          }
        />
      )}

      {isOrgClaimant && (
        <>
          {isLoadingOrg && !orgData ? (
            <Skeleton className="h-28 w-full rounded-2xl border border-border" />
          ) : (
            orgData && (
              <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
                <div className="flex flex-col justify-between gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                  <div className="flex items-center gap-2.5">
                    <Building2 strokeWidth={1.5} className="h-4 w-4 text-gold-hover" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-ink">
                          {orgData.name}
                        </h2>
                        <span className="rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
                          {orgData.code}
                        </span>
                        <Badge
                          variant={orgData.is_active ? "success" : "danger"}
                          size="sm"
                          dot
                        >
                          {orgData.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {[orgData.org_type, orgData.city, orgData.state]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canAccessBulkRequests && (
                      <Link href="/portal/bulk-requests">
                        <Button variant="secondary" size="sm">
                          <FolderKanban strokeWidth={1.5} className="h-3.5 w-3.5" />
                          <span>Bulk requests</span>
                        </Button>
                      </Link>
                    )}
                    {canReadTeam && (
                      <Link href="/portal/team">
                        <Button size="sm">
                          <Users strokeWidth={1.5} className="h-3.5 w-3.5" />
                          <span>Organisation team</span>
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0">
                  <div className="p-5">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                      Total cases
                    </p>
                    <p className="mt-2 text-2xl font-medium tabular-nums text-ink">
                      {orgData.total_cases}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                      Active cases
                    </p>
                    <p className="mt-2 text-2xl font-medium tabular-nums text-ink">
                      {orgData.active_cases}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                      Active folders
                    </p>
                    <p className="mt-2 text-2xl font-medium tabular-nums text-ink">
                      {orgData.active_folders}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                      Pending requests
                    </p>
                    <p className="mt-2 text-2xl font-medium tabular-nums text-ink">
                      {orgData.pending_bulk_requests}
                    </p>
                  </div>
                </div>
              </section>
            )
          )}

          {orgData && orgData.assigned_case_managers.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
              <div className="border-b border-border px-5 py-4 sm:px-6">
                <h2 className="text-sm font-semibold text-ink">
                  Assigned Case Managers
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Registry contacts coordinating your organisation&apos;s cases.
                  Arbitrator identities remain confidential under neutrality rules.
                </p>
              </div>
              <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
                {orgData.assigned_case_managers.map((cm) => (
                  <div key={cm.user_id} className="space-y-2 p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {cm.full_name}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {[cm.designation, cm.department].filter(Boolean).join(" · ") ||
                            "Case Manager"}
                        </p>
                      </div>
                      {cm.staff_code && (
                        <Badge variant="neutral" size="sm">
                          <span className="font-mono">{cm.staff_code}</span>
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                      {cm.email && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail strokeWidth={1.5} className="h-3.5 w-3.5" />
                          {cm.email}
                        </span>
                      )}
                      {cm.phone && (
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Phone strokeWidth={1.5} className="h-3.5 w-3.5" />
                          {cm.phone}
                        </span>
                      )}
                      <span className="tabular-nums">
                        {cm.active_case_count} active case(s)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <section className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-6 transition-colors hover:bg-canvas/55">
          <Briefcase strokeWidth={1.5} className="h-[18px] w-[18px] text-gold-hover" />
          <h2 className="mt-4 text-sm font-semibold text-ink">
            {isBorrower ? "Your case" : "Your cases"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {isBorrower
              ? "Active proceedings linked to your Loan ID will appear here."
              : "Your draft and active disputes will be listed here."}
          </p>
        </div>

        <div className="p-6 transition-colors hover:bg-canvas/55">
          <FileText strokeWidth={1.5} className="h-[18px] w-[18px] text-gold-hover" />
          <h2 className="mt-4 text-sm font-semibold text-ink">Documents</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Notices, filings, and signed orders shared with you appear here.
          </p>
        </div>

        <div className="p-6 transition-colors hover:bg-canvas/55">
          <Calendar strokeWidth={1.5} className="h-[18px] w-[18px] text-gold-hover" />
          <h2 className="mt-4 text-sm font-semibold text-ink">Hearings</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            One-click online hearing links appear here once scheduled.
          </p>
        </div>
      </section>

      {!isBorrower && (
        <div className="flex flex-wrap items-center gap-5 text-xs text-ink-muted">
          {canReadTeam && (
            <Link
              href="/portal/team"
              className="group inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-gold-hover"
            >
              <span>Organisation team</span>
              <ArrowRight
                strokeWidth={1.6}
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
          )}
          <Link
            href="/change-password"
            className="group inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-gold-hover"
          >
            <span>Change password</span>
            <ArrowRight
              strokeWidth={1.6}
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      )}
    </div>
  );
}