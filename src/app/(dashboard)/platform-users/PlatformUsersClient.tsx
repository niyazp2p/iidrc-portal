"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/ui";
import { ArbitratorsTab } from "@/components/platform-users/ArbitratorsTab";
import { ClaimantOrgsTab } from "@/components/platform-users/ClaimantOrgTabs";
import { RespondentsTab } from "@/components/platform-users/RespondentsTab";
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

  const availableTabs: Array<{ id: HubTab; label: string }> = [
    ...(canManageOrgs
      ? [{ id: "orgs" as const, label: "Claimant organizations" }]
      : []),
    ...(canManageArbitrators
      ? [{ id: "arbitrators" as const, label: "Arbitrators" }]
      : []),
    ...(canReadRespondents
      ? [{ id: "respondents" as const, label: "Borrowers" }]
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
    } else if (!availableTabs.some((t) => t.id === activeTab) && availableTabs[0]) {
      setActiveTab(availableTabs[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedTab, canManageOrgs, canManageArbitrators, canReadRespondents]);

  if (availableTabs.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to manage platform organizations or panel users.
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
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[26px]">
          Platform Users
        </h2>
        <p className="mt-1 text-[13.5px] text-ink-muted">
          Manage claimant organizations, empanelled arbitrators, and borrower accounts.
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div
          role="tablist"
          aria-label="Platform user categories"
          className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 sm:px-6"
        >
          {availableTabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(t.id)}
                className={cn(
                  "relative shrink-0 px-3.5 py-3.5 text-xs font-medium transition-colors cursor-pointer",
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                <span>{t.label}</span>
                {active && (
                  <motion.span
                    layoutId="platform-users-hub-tab-bar"
                    transition={{ duration: 0.22, ease: EASE_SLEEK }}
                    className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gold"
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