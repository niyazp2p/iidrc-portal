"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { useClaimantOrgsList } from "@/hooks/usePlatformUsers";
import { parseApiError } from "@/lib/api/errors";
import { CLIENT_ORG_TYPE_OPTIONS } from "@/lib/platformUsers";
import { cn } from "@/lib/utils";
import type { ClientOrgListParams, ClientOrgType } from "@/types/platformUsers";
import { ClientOrgFormDrawer } from "./ClientOrgFormDrawer";
import { OrgTypeBadge } from "./OrgTypeBadge";

const PAGE_SIZE = 20;

export function ClaimantOrgsTab() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [orgType, setOrgType] = useState<"" | ClientOrgType>("");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "inactive">(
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

  const params = useMemo<ClientOrgListParams>(() => {
    const p: ClientOrgListParams = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    };
    if (debouncedSearch) p.search = debouncedSearch;
    if (orgType) p.org_type = orgType;
    if (activeFilter === "active") p.is_active = true;
    else if (activeFilter === "inactive") p.is_active = false;
    return p;
  }, [debouncedSearch, orgType, activeFilter, page]);

  const { data, isLoading, isFetching, error, refetch } =
    useClaimantOrgsList(params);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(
    debouncedSearch || orgType || activeFilter !== "all"
  );
  const apiError = error ? parseApiError(error) : null;

  function resetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setOrgType("");
    setActiveFilter("all");
    setPage(0);
  }

  return (
    <div>
      {/* Filter & Action Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 lg:max-w-xs">
            <Search
              strokeWidth={1.6}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Name, code, or GSTIN…"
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
            aria-label="Filter by organization type"
            value={orgType}
            onChange={(e) => {
              setOrgType(e.target.value as "" | ClientOrgType);
              setPage(0);
            }}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold"
          >
            <option value="">All types</option>
            {CLIENT_ORG_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by active state"
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(
                e.target.value as "all" | "active" | "inactive"
              );
              setPage(0);
            }}
            className="h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-ink outline-none transition hover:border-ink/25 focus:border-gold"
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink cursor-pointer"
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
            <span>Add organization</span>
          </Button>
        </div>
      </div>

      {apiError && (
        <div className="p-5">
          <AlertBanner
            variant="error"
            title="Could not load organizations"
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
            <Building2 strokeWidth={1.5} className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            No claimant organizations found
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {hasFilters
              ? "Try clearing your search or selecting a different filter."
              : "Add your first NBFC, Bank, or corporate claimant organization."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {hasFilters && (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              Add organization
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
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">GSTIN</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3 text-right">Users</th>
                  <th className="px-4 py-3 text-right">Cases</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {items.map((org) => (
                  <tr
                    key={org.id}
                    className="group transition-colors hover:bg-canvas/70"
                  >
                    <td className="max-w-[260px] px-5 py-3.5">
                      <Link
                        href={`/platform-users/orgs/${org.id}`}
                        className="block min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-ink">
                            {org.code}
                          </span>
                          {org.serial_prefix &&
                            org.serial_prefix !== org.code && (
                              <span className="rounded border border-border bg-canvas px-1.5 py-[1px] font-mono text-[10px] text-ink-muted">
                                {org.serial_prefix}
                              </span>
                            )}
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-ink transition-colors group-hover:text-gold-hover">
                          {org.name}
                        </p>
                      </Link>
                    </td>

                    <td className="px-4 py-3.5">
                      <OrgTypeBadge orgType={org.org_type} />
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-ink-muted">
                      {org.gstin ?? "—"}
                    </td>

                    <td className="max-w-[160px] truncate px-4 py-3.5 text-ink-muted">
                      {[org.city, org.state].filter(Boolean).join(", ") || "—"}
                    </td>

                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                      {org.user_count}
                    </td>

                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                      {org.case_count}
                    </td>

                    <td className="px-4 py-3.5">
                      <Badge
                        variant={org.is_active ? "success" : "neutral"}
                        size="sm"
                        dot
                      >
                        {org.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/platform-users/orgs/${org.id}`}
                        aria-label={`Open ${org.name}`}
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
            {items.map((org) => (
              <Link
                key={org.id}
                href={`/platform-users/orgs/${org.id}`}
                className="block px-4 py-4 transition-colors active:bg-canvas"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-ink">
                      {org.code}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                      {org.name}
                    </p>
                  </div>
                  <Badge
                    variant={org.is_active ? "success" : "neutral"}
                    size="sm"
                    dot
                  >
                    {org.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-ink-muted">
                  <OrgTypeBadge orgType={org.org_type} />
                  <span>{org.user_count} users</span>
                  <span>·</span>
                  <span>{org.case_count} cases</span>
                  {(org.city || org.state) && (
                    <>
                      <span>·</span>
                      <span>
                        {[org.city, org.state].filter(Boolean).join(", ")}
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

      <ClientOrgFormDrawer
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
      />
    </div>
  );
}