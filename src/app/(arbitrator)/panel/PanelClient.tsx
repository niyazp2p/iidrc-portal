"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { AlertBanner, Badge, Button, Input, Skeleton } from "@/components/ui";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { useCasesList } from "@/hooks/useCases";
import { parseApiError } from "@/lib/api/errors";
import { formatCurrency, isValidUuid } from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { CaseListParams, CaseStatus } from "@/types/cases";

type PanelTab = "all" | "active" | "paused" | "archived";

const TABS: Array<{ id: PanelTab; label: string }> = [
  { id: "all", label: "All assigned" },
  { id: "active", label: "Active" },
  { id: "paused", label: "On hold" },
  { id: "archived", label: "Closed" },
];

const PAGE_SIZE = 15;

export function PanelClient() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [tab, setTab] = useState<PanelTab>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);

  const [lookupOpen, setLookupOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [caseIdInput, setCaseIdInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Lightweight KPI counts
  const allCountQuery = useCasesList({ limit: 1, offset: 0 }, Boolean(user));
  const activeCountQuery = useCasesList(
    { status: "REGISTERED" as CaseStatus, is_archived: false, limit: 1, offset: 0 },
    Boolean(user)
  );
  const pausedCountQuery = useCasesList(
    { is_paused: true, limit: 1, offset: 0 },
    Boolean(user)
  );
  const archivedCountQuery = useCasesList(
    { is_archived: true, limit: 1, offset: 0 },
    Boolean(user)
  );

  const queryParams = useMemo<CaseListParams>(() => {
    const p: CaseListParams = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    };
    if (debouncedSearch) p.search = debouncedSearch;
    if (tab === "active") {
      p.status = "REGISTERED" as CaseStatus;
      p.is_archived = false;
    } else if (tab === "paused") {
      p.is_paused = true;
    } else if (tab === "archived") {
      p.is_archived = true;
    }
    return p;
  }, [tab, debouncedSearch, page]);

  const { data, isLoading, isFetching, error, refetch } = useCasesList(
    queryParams,
    Boolean(user)
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const apiError = error ? parseApiError(error) : null;

  // Auto-open direct lookup only if the directory fails or the panelist has zero cases yet
  useEffect(() => {
    if (!isLoading && (apiError || (allCountQuery.data && allCountQuery.data.total === 0))) {
      setLookupOpen(true);
    }
  }, [isLoading, apiError, allCountQuery.data]);

  if (!user) return null;

  const firstName = user.full_name.trim().split(/\s+/)[0] ?? user.full_name;

  function handleOpenCase(e: FormEvent) {
    e.preventDefault();
    const cleaned = caseIdInput.trim();
    if (!isValidUuid(cleaned)) {
      setInputError("Enter a valid case reference from your invitation email.");
      return;
    }
    setInputError(null);
    router.push(`/panel/cases/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="gold" size="sm" dot>
              Arbitrator
            </Badge>
            {user.staff_code && (
              <Badge variant="neutral" size="sm">
                <span className="font-mono">{user.staff_code}</span>
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[28px]">
            Welcome, {firstName}.
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Review assigned proceedings, sign Section 12(1) declarations, and
            inspect unlocked Case Vault filings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setLookupOpen((v) => !v)}
          >
            <KeyRound strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
            <span>Open by invite ID</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw
              strokeWidth={1.6}
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-300",
                isFetching && "rotate-180 text-gold-hover"
              )}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </section>

      {/* Collapsible Direct Invite ID Lookup */}
      <AnimatePresence initial={false}>
        {lookupOpen && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: EASE_SLEEK }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl border border-gold/35 bg-surface p-4 shadow-soft sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xs font-semibold text-ink">
                    Open a case from an invitation email
                  </h2>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    Paste the case reference from your invitation email to
                    accept/decline and upload your Section 12(1) declaration.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLookupOpen(false)}
                  aria-label="Close lookup"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <form
                onSubmit={handleOpenCase}
                noValidate
                className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-start"
              >
                <div className="flex-1">
                  <Input
                    aria-label="Case reference ID"
                    placeholder="Paste case reference ID from email…"
                    value={caseIdInput}
                    error={inputError}
                    className="font-mono text-xs"
                    onChange={(e) => {
                      setCaseIdInput(e.target.value);
                      if (inputError) setInputError(null);
                    }}
                  />
                </div>
                <Button type="submit" size="md" className="shrink-0 sm:h-11">
                  <span>Open case</span>
                  <ArrowRight strokeWidth={1.65} className="h-4 w-4" />
                </Button>
              </form>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Interactive KPI Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-soft sm:gap-px sm:divide-y-0 sm:bg-border lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setTab("all");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            tab === "all" && "bg-gold-soft/25"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Total assigned
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {allCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            All linked proceedings
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("active");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            tab === "active" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Active
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-emerald-700">
            {activeCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Currently in progress
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("paused");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            tab === "paused" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            On hold
          </p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
              (pausedCountQuery.data?.total ?? 0) > 0
                ? "text-amber-700"
                : "text-ink"
            )}
          >
            {pausedCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Temporarily paused
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("archived");
            setPage(0);
          }}
          className={cn(
            "bg-surface p-4 text-left transition-colors hover:bg-canvas/70 sm:p-5 cursor-pointer",
            tab === "archived" && "bg-gold-soft/35"
          )}
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Closed
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {archivedCountQuery.data?.total ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Completed or archived
          </p>
        </button>
      </section>

      {/* Assigned Cases Directory */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div
            role="tablist"
            aria-label="Filter assigned cases"
            className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0"
          >
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(t.id);
                    setPage(0);
                  }}
                  className={cn(
                    "relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    active ? "text-ink" : "text-ink-muted hover:text-ink"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="panel-cases-tab-pill"
                      transition={{ duration: 0.2, ease: EASE_SLEEK }}
                      className="absolute inset-0 rounded-full border border-gold/35 bg-gold-soft"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search
              strokeWidth={1.6}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search case no, Loan ID, or title…"
              className="h-9 w-full rounded-full border border-border bg-canvas pl-8.5 pr-8 text-xs text-ink placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedSearch("");
                  setPage(0);
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
              >
                <X strokeWidth={1.75} className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {apiError && (
          <div className="p-5">
            <AlertBanner
              variant={apiError.status === 403 ? "info" : "error"}
              title={
                apiError.status === 403
                  ? "Use your invitation ID to open cases"
                  : "Could not load assigned cases"
              }
              message={apiError.message}
              action={
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
              <Briefcase strokeWidth={1.5} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              {debouncedSearch || tab !== "all"
                ? "No cases match this filter"
                : "No assigned cases listed yet"}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
              {debouncedSearch || tab !== "all"
                ? "Try clearing your search or switching back to All assigned."
                : "If you received a new invitation email, paste the case reference in the lookup box above to respond and upload your Section 12(1) declaration."}
            </p>
            {(debouncedSearch || tab !== "all") && (
              <div className="mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setTab("all");
                    setSearchInput("");
                    setDebouncedSearch("");
                    setPage(0);
                  }}
                >
                  Show all assigned
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div
              data-lenis-prevent
              className={cn(
                "hidden overflow-x-auto md:block transition-opacity duration-150",
                isFetching && "opacity-75"
              )}
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-5 py-3">Case</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3 text-right">Claim amount</th>
                    <th className="px-4 py-3">Updated</th>
                    <th className="px-5 py-3 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="group transition-colors hover:bg-canvas/70"
                    >
                      <td className="max-w-[320px] px-5 py-3.5">
                        <Link
                          href={`/panel/cases/${item.id}`}
                          className="block min-w-0"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-ink">
                              {item.case_no ?? "Pending Docket"}
                            </span>
                            {item.loan_id && (
                              <span className="rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                {item.loan_id}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-ink-muted">
                            {item.dispute_category}
                          </p>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <CaseStatusBadge
                          status={item.status}
                          isPaused={item.is_sla_paused}
                        />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-ink-muted">
                        {String(item.current_stage).padStart(2, "0")} / 11
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                        {formatCurrency(item.claim_amount, item.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                        {formatISTDate(item.created_at ?? item.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/panel/cases/${item.id}`}
                          aria-label={`Open ${item.case_no ?? item.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-surface hover:text-gold-hover"
                        >
                          <ArrowUpRight strokeWidth={1.6} className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-border md:hidden">
              {items.map((item) => (
                <Link
                  key={item.id}
                  href={`/panel/cases/${item.id}`}
                  className="block px-4 py-4 transition-colors active:bg-canvas"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-ink">
                        {item.case_no ?? "Pending Docket"}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                        {item.title}
                      </p>
                    </div>
                    <CaseStatusBadge
                      status={item.status}
                      isPaused={item.is_sla_paused}
                    />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-ink-muted">
                    <span className="font-semibold text-ink">
                      {formatCurrency(item.claim_amount, item.currency)}
                    </span>
                    <span>·</span>
                    <span>
                      Stage {String(item.current_stage).padStart(2, "0")}
                    </span>
                    <span>·</span>
                    <span>
                      {formatISTDate(item.created_at ?? item.created_at)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/55 px-4 py-3 text-xs text-ink-muted sm:px-5">
                <span className="tabular-nums">
                  Showing {page * PAGE_SIZE + 1}–
                  {Math.min((page + 1) * PAGE_SIZE, total)} of {total}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
                  >
                    <ChevronLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="px-2 tabular-nums">
                    {page + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page + 1 >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink disabled:opacity-45 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight strokeWidth={1.6} className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Compact Collapsible Neutrality Guide */}
      <section className="overflow-hidden rounded-2xl border border-gold/30 bg-gold-soft/45">
        <button
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          aria-expanded={guideOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-gold-soft/70 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-xs">
            <Scale strokeWidth={1.65} className="h-4 w-4 shrink-0 text-gold-hover" />
            <span className="font-semibold text-ink">
              How Section 12(1) onboarding works
            </span>
          </div>
          <ChevronDown
            strokeWidth={1.7}
            className={cn(
              "h-4 w-4 text-ink-muted transition-transform duration-200",
              guideOpen && "rotate-180 text-ink"
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {guideOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_SLEEK }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 divide-y divide-gold/20 border-t border-gold/20 text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="flex items-start gap-3 px-5 py-4">
                  <span className="font-mono text-[11px] font-semibold text-gold-hover">
                    01
                  </span>
                  <div>
                    <p className="font-semibold text-ink">Respond to invite</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Accept or decline after reviewing conflict details.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 px-5 py-4">
                  <span className="font-mono text-[11px] font-semibold text-gold-hover">
                    02
                  </span>
                  <div>
                    <p className="font-semibold text-ink">Upload declaration</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Submit your signed PDF to unlock the Case Vault.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 px-5 py-4">
                  <span className="font-mono text-[11px] font-semibold text-gold-hover">
                    03
                  </span>
                  <div>
                    <p className="font-semibold text-ink">Proceed online</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Review filings, track stages, and upload signed orders.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck strokeWidth={1.6} className="h-3.5 w-3.5 text-gold-hover" />
          Protected by IIDRC impartiality safeguards
        </span>

        <Link
          href="/change-password"
          className="group inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-gold-hover"
        >
          <span>Change password</span>
          <ArrowRight
            strokeWidth={1.65}
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </div>
  );
}