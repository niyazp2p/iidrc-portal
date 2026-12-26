"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Briefcase, Building2, Scale, Users } from "lucide-react";
import { Button } from "@/components/ui";
import { ArbitratorsTab } from "@/components/platform-users/ArbitratorsTab";
import { ClaimantOrgsTab } from "@/components/platform-users/ClaimantOrgTabs";
import { RespondentsTab } from "@/components/platform-users/RespondentsTab";
import {
  useArbitratorsList,
  useClaimantOrgsList,
  useRespondentsList,
} from "@/hooks/usePlatformUsers";
import { EASE_SLEEK } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

type HubTab = "orgs" | "arbitrators" | "respondents";

export function PlatformUsersClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const canManageOrgs = hasPermission("users:claimants:manage");
  const canManageArbitrators = hasPermission("users:arbitrators:manage");
  const canReadRespondents = hasAnyPermission(
    "users:claimants:manage",
    "cases:read:all"
  );
  const canReadCases = hasAnyPermission("cases:read:all", "cases:read:assigned");

  // Lightweight KPI count queries
  const orgsCountQuery = useClaimantOrgsList(
    { limit: 1, offset: 0 },
    canManageOrgs,
    60_000
  );
  const arbsCountQuery = useArbitratorsList(
    { limit: 1, offset: 0 },
    canManageArbitrators
  );
  const respCountQuery = useRespondentsList(
    { limit: 1, offset: 0 },
    canReadRespondents
  );

  const orgsTotal = orgsCountQuery.data?.total;
  const arbsTotal = arbsCountQuery.data?.total;
  const respTotal = respCountQuery.data?.total;

  const availableTabs: Array<{
    id: HubTab;
    label: string;
    shortLabel: string;
    description: string;
    icon: typeof Building2;
    count?: number;
  }> = [
    ...(canManageOrgs
      ? [
          {
            id: "orgs" as const,
            label: "Claimant organizations",
            shortLabel: "Organizations",
            description: "NBFCs, banks & corporate claimants",
            icon: Building2,
            count: orgsTotal,
          },
        ]
      : []),
    ...(canManageArbitrators
      ? [
          {
            id: "arbitrators" as const,
            label: "Arbitrators",
            shortLabel: "Arbitrators",
            description: "Empanelled independent neutrals",
            icon: Scale,
            count: arbsTotal,
          },
        ]
      : []),
    ...(canReadRespondents
      ? [
          {
            id: "respondents" as const,
            label: "Borrowers",
            shortLabel: "Borrowers",
            description: "Loan-ID linked respondent accounts",
            icon: Users,
            count: respTotal,
          },
        ]
      : []),
  ];

  const requestedTab = searchParams.get("tab") as HubTab | null;
  const fallbackTab = availableTabs[0]?.id ?? "orgs";

  const [activeTab, setActiveTab] = useState<HubTab>(() =>
    requestedTab && availableTabs.some((t) => t.id === requestedTab)
      ? requestedTab
      : fallbackTab
  );

  useEffect(() => {
    if (
      requestedTab &&
      availableTabs.some((t) => t.id === requestedTab) &&
      requestedTab !== activeTab
    ) {
      setActiveTab(requestedTab);
    } else if (
      !availableTabs.some((t) => t.id === activeTab) &&
      availableTabs[0]
    ) {
      setActiveTab(availableTabs[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedTab, canManageOrgs, canManageArbitrators, canReadRespondents]);

  if (availableTabs.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to manage platform organizations or panel
          users.
        </p>
        <Link href="/dashboard" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to overview
          </Button>
        </Link>
      </div>
    );
  }

  function selectTab(next: HubTab) {
    setActiveTab(next);
    router.replace(`/platform-users?tab=${next}`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[26px]">
            Platform Users
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Manage claimant organizations, empanelled arbitrators, and borrower
            accounts.
          </p>
        </div>

        {canReadCases && (
          <Link href="/cases">
            <Button variant="secondary" size="sm">
              <Briefcase strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
              <span>View cases</span>
            </Button>
          </Link>
        )}
      </section>

      {/* Interactive KPI Strip */}
      <section
        className={cn(
          "grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border",
          availableTabs.length === 3
            ? "sm:grid-cols-3"
            : availableTabs.length === 2
              ? "sm:grid-cols-2"
              : "sm:grid-cols-1"
        )}
      >
        {availableTabs.map((t) => {
          const active = activeTab === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className={cn(
                "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
                active && "bg-gold-soft/30"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  {t.label}
                </p>
                <Icon
                  strokeWidth={1.65}
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-gold-hover" : "text-ink-muted/70"
                  )}
                />
              </div>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
                {t.count !== undefined ? t.count.toLocaleString("en-IN") : "—"}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                {t.description}
              </p>
            </button>
          );
        })}
      </section>

      {/* Main Directory Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div
          role="tablist"
          aria-label="Platform user categories"
          className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 sm:px-6"
        >
          {availableTabs.map((t) => {
            const active = activeTab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(t.id)}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-2 px-3.5 py-3.5 text-xs font-semibold transition-colors cursor-pointer",
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                <Icon
                  strokeWidth={1.6}
                  className={cn(
                    "h-3.5 w-3.5",
                    active ? "text-gold-hover" : "text-ink-muted"
                  )}
                />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span className="rounded-full border border-border bg-canvas px-2 py-[1px] text-[10px] font-semibold tabular-nums text-ink-muted">
                    {t.count.toLocaleString("en-IN")}
                  </span>
                )}
                {active && (
                  <motion.span
                    layoutId="platform-users-hub-tab-bar"
                    transition={{ duration: 0.22, ease: EASE_SLEEK }}
                    className="absolute inset-x-1 bottom-0 h-[2.5px] rounded-full bg-gold"
                  />
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_SLEEK }}
          >
            {activeTab === "orgs" && canManageOrgs && <ClaimantOrgsTab />}
            {activeTab === "arbitrators" && canManageArbitrators && (
              <ArbitratorsTab />
            )}
            {activeTab === "respondents" && canReadRespondents && (
              <RespondentsTab />
            )}
          </motion.div>
        </AnimatePresence>
      </section>
    </div>
  );
}