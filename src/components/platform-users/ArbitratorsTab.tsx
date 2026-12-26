"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  Scale,
  Search,
  X,
} from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import { useArbitratorsList } from "@/hooks/usePlatformUsers";
import { parseApiError } from "@/lib/api/errors";
import { getInitials } from "@/lib/navigation";
import {
  ARBITRATOR_EXPERTISE_PRESETS,
  EMPANELMENT_STATUS_OPTIONS,
} from "@/lib/platformUsers";
import { cn } from "@/lib/utils";
import type {
  ArbitratorListParams,
  EmpanelmentStatus,
} from "@/types/platformUsers";
import { ArbitratorFormDrawer } from "./ArbitratorFormDrawer";
import { EmpanelmentBadge } from "./EmpanelmentBadge";

const PAGE_SIZE = 20;

export function ArbitratorsTab() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [expertiseTag, setExpertiseTag] = useState("");
  const [empanelmentStatus, setEmpanelmentStatus] = useState<
    "" | EmpanelmentStatus
  >("");
  const [panelFilter, setPanelFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const params = useMemo<ArbitratorListParams>(() => {
    const p: ArbitratorListParams = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    };
    if (debouncedSearch) p.search = debouncedSearch;
    if (expertiseTag) p.expertise_tag = expertiseTag;
    if (empanelmentStatus) p.empanelment_status = empanelmentStatus;
    if (panelFilter === "active") p.is_active = true;
    else if (panelFilter === "inactive") p.is_active = false;
    return p;
  }, [debouncedSearch, expertiseTag, empanelmentStatus, panelFilter, page]);

  const { data, isLoading, isFetching, error, refetch } =
    useArbitratorsList(params);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(
    debouncedSearch ||
      expertiseTag ||
      empanelmentStatus ||
      panelFilter !== "all"
  );
  const apiError = error ? parseApiError(error) : null;

  function resetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setExpertiseTag("");
    setEmpanelmentStatus("");
    setPanelFilter("all");
    setPage(0);
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 lg:max-w-xs">
            <Search
              strokeWidth={1.6}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Name, panel ID, Bar No., or city…"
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

          <select
            aria-label="Filter by expertise"
            value={expertiseTag}
            onChange={(e) => {
              setExpertiseTag(e.target.value);
              setPage(0);
            }}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold"
          >
            <option value="">All expertise</option>
            {ARBITRATOR_EXPERTISE_PRESETS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by empanelment status"
            value={empanelmentStatus}
            onChange={(e) => {
              setEmpanelmentStatus(e.target.value as "" | EmpanelmentStatus);
              setPage(0);
            }}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold"
          >
            <option value="">All empanelment</option>
            {EMPANELMENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by panel availability"
            value={panelFilter}
            onChange={(e) => {
              setPanelFilter(e.target.value as "all" | "active" | "inactive");
              setPage(0);
            }}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold"
          >
            <option value="all">Panel: All</option>
            <option value="active">Panel: Active</option>
            <option value="inactive">Panel: Inactive</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink cursor-pointer"
            >
              <RotateCcw strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 self-start lg:self-auto">
          {!isLoading && !apiError && (
            <span className="rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium tabular-nums text-ink-muted">
              {total} total
            </span>
          )}
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus strokeWidth={1.75} className="h-3.5 w-3.5" />
            <span>Empanel arbitrator</span>
          </Button>
        </div>
      </div>

      {apiError && (
        <div className="p-5">
          <AlertBanner
            variant="error"
            title="Could not load arbitrators"
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
            action={
              <button
                type="button"
                onClick={() => void refetch()}
                className="font-medium underline decoration-gold underline-offset-4 cursor-pointer"
              >
                Retry
              </button>
            }
          />
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-canvas text-ink-muted">
            <Scale strokeWidth={1.5} className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            No arbitrators found
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {hasFilters
              ? "Try clearing your search or selecting a different filter."
              : "Empanel your first independent neutral to assign cases."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {hasFilters && (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              Empanel arbitrator
            </Button>
          </div>
        </div>
      ) : (
        <>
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
                  <th className="px-5 py-3">Arbitrator</th>
                  <th className="px-4 py-3">Expertise</th>
                  <th className="px-4 py-3">Credentials</th>
                  <th className="px-4 py-3">Empanelment</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3 text-right">Cap</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {items.map((arb) => (
                  <tr
                    key={arb.user_id}
                    className="group transition-colors hover:bg-canvas/70"
                  >
                    <td className="max-w-[260px] px-5 py-3.5">
                      <Link
                        href={`/platform-users/arbitrators/${arb.user_id}`}
                        className="flex min-w-0 items-center gap-3"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111214] text-[10px] font-semibold text-white">
                          {getInitials(arb.full_name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
                              {arb.full_name}
                            </span>
                            {arb.staff_code && (
                              <span className="shrink-0 rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                {arb.staff_code}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                            {[arb.city, arb.state].filter(Boolean).join(", ") ||
                              arb.email ||
                              "—"}
                          </p>
                        </div>
                      </Link>
                    </td>

                    <td className="max-w-[220px] px-4 py-3.5">
                      {arb.expertise_tags.length === 0 ? (
                        <span className="text-ink-muted/70">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {arb.expertise_tags.slice(0, 2).map((tag) => (
                            <Badge key={tag} variant="gold" size="sm">
                              {tag}
                            </Badge>
                          ))}
                          {arb.expertise_tags.length > 2 && (
                            <Badge variant="neutral" size="sm">
                              +{arb.expertise_tags.length - 2}
                            </Badge>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="max-w-[180px] px-4 py-3.5 text-ink-muted">
                      <p className="truncate font-medium text-ink">
                        {arb.qualification ?? "—"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] tabular-nums">
                        {[
                          arb.bar_council_no,
                          arb.years_experience !== null &&
                          arb.years_experience !== undefined
                            ? `${arb.years_experience} yrs`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <EmpanelmentBadge status={arb.empanelment_status} />
                        {!arb.is_active && (
                          <Badge variant="neutral" size="sm">
                            Hidden
                          </Badge>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <UserStatusBadge status={arb.user_status} />
                    </td>

                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                      {arb.max_active_cases}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/platform-users/arbitrators/${arb.user_id}`}
                        aria-label={`Open ${arb.full_name}`}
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

          <div className="divide-y divide-border md:hidden">
            {items.map((arb) => (
              <Link
                key={arb.user_id}
                href={`/platform-users/arbitrators/${arb.user_id}`}
                className="block px-4 py-4 transition-colors active:bg-canvas"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {arb.full_name}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {arb.staff_code ?? arb.email ?? "—"}
                    </p>
                  </div>
                  <EmpanelmentBadge status={arb.empanelment_status} />
                </div>

                {arb.expertise_tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {arb.expertise_tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="gold" size="sm">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-ink-muted">
                  <span>Max {arb.max_active_cases} cases</span>
                  {(arb.city || arb.state) && (
                    <>
                      <span>·</span>
                      <span>
                        {[arb.city, arb.state].filter(Boolean).join(", ")}
                      </span>
                    </>
                  )}
                </div>
              </Link>
            ))}
          </div>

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
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink transition-colors hover:border-gold/50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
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
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink transition-colors hover:border-gold/50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight strokeWidth={1.6} className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}

      <ArbitratorFormDrawer
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
      />
    </div>
  );
}