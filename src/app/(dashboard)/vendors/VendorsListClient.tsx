"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { VendorOnboardingDrawer } from "@/components/vendors/VendorOnboaridngDrawer";
import { useVendorsList } from "@/hooks/useVendors";
import { cn } from "@/lib/utils";
import {
  VENDOR_CATEGORY_LABELS,
  VENDOR_CATEGORY_OPTIONS,
  VENDOR_STATUS_META,
} from "@/lib/vendors";
import { useAuthStore } from "@/stores/authStore";
import type { VendorCategory, VendorStatus } from "@/types/vendors";

const PAGE_SIZE = 20;

const STATUS_TABS: Array<{ id: VendorStatus | "ALL"; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "ACTIVE", label: "Active" },
  { id: "PENDING_REVIEW", label: "Pending review" },
  { id: "SUSPENDED", label: "Suspended" },
  { id: "REJECTED", label: "Rejected" },
];

export function VendorsListClient() {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canManage = hasPermission("vendors:manage");

  const [statusTab, setStatusTab] = useState<VendorStatus | "ALL">("ALL");
  const [category, setCategory] = useState<VendorCategory | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data, isLoading, isFetching, error, refetch } = useVendorsList({
    status: statusTab === "ALL" ? undefined : statusTab,
    category: category || undefined,
    search: search.trim() || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
            Courier Vendors
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Onboard physical legal-notice couriers, verify KYC/NDA compliance, and manage portal operators.
          </p>
        </div>
        {canManage && (
          <Button size="md" onClick={() => setDrawerOpen(true)}>
            <Plus strokeWidth={1.7} className="h-4 w-4" />
            <span>Onboard vendor</span>
          </Button>
        )}
      </section>

      {/* Main Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
            {STATUS_TABS.map((t) => {
              const active = statusTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(t.id);
                    setPage(0);
                  }}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border border-gold/35 bg-gold-soft text-ink"
                      : "text-ink-muted hover:text-ink"
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as VendorCategory | "");
                setPage(0);
              }}
              className="h-9 rounded-full border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold"
            >
              <option value="">All categories</option>
              {VENDOR_CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Code, entity, or GSTIN"
                className="h-9 w-full rounded-full border border-border bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted/60 outline-none focus:border-gold focus:bg-surface"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load vendors"
              message={error instanceof Error ? error.message : "Please try again."}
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
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-ink-muted">
              <Truck strokeWidth={1.5} className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-ink">No courier vendors found</p>
            <p className="mt-1 text-xs text-ink-muted">
              Onboard a verified courier partner to enable Stage 02 physical notice dispatch.
            </p>
            {canManage && (
              <div className="mt-4">
                <Button size="sm" onClick={() => setDrawerOpen(true)}>
                  Onboard vendor
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div
              className={cn(
                "overflow-x-auto transition-opacity",
                isFetching && "opacity-75"
              )}
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    <th className="px-5 py-3">Vendor</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Compliance</th>
                    <th className="px-4 py-3 text-right">Users</th>
                    <th className="px-4 py-3 text-right">Active Dispatches</th>
                    <th className="px-4 py-3">Next Audit</th>
                    <th className="px-5 py-3 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {items.map((v) => {
                    const meta = VENDOR_STATUS_META[v.status];
                    const checksDone =
                      Number(v.verified_evidentiary_validity) +
                      Number(v.verified_case_id_binding) +
                      Number(v.verified_nda_data_purge);
                    return (
                      <tr key={v.id} className="group hover:bg-canvas/70">
                        <td className="px-5 py-3.5">
                          <Link href={`/vendors/${v.id}`} className="block">
                            <span className="font-mono text-[11px] font-semibold text-ink">
                              {v.vendor_code}
                            </span>
                            <p className="mt-0.5 font-medium text-ink group-hover:text-gold-hover">
                              {v.legal_entity_name}
                            </p>
                            {v.brand_name && (
                              <p className="text-[11px] text-ink-muted">{v.brand_name}</p>
                            )}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-ink-muted">
                          {VENDOR_CATEGORY_LABELS[v.category] ?? v.category}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={meta.variant} size="sm" dot>
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded border border-border bg-canvas px-1.5 py-0.5 text-[10.5px] tabular-nums text-ink-muted">
                              <ShieldCheck strokeWidth={1.5} className="h-3 w-3 text-gold-hover" />
                              {checksDone}/3
                            </span>
                            {v.india_post_fallback && (
                              <Badge variant="neutral" size="sm">
                                India Post
                              </Badge>
                            )}
                            <span className="text-[10.5px] text-ink-muted">
                              {v.data_retention_days}d purge
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                          {v.user_count}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                          {v.active_dispatch_count}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                          {v.next_audit_date ?? "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            href={`/vendors/${v.id}`}
                            aria-label={`Open ${v.vendor_code}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-ink-muted hover:border-border hover:bg-surface hover:text-gold-hover"
                          >
                            <ArrowUpRight strokeWidth={1.5} className="h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/50 px-4 py-3 text-xs text-ink-muted sm:px-5">
              <span className="tabular-nums">
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:border-gold/50 disabled:opacity-45 cursor-pointer"
                >
                  <ChevronLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-2 tabular-nums">
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:border-gold/50 disabled:opacity-45 cursor-pointer"
                >
                  Next
                  <ChevronRight strokeWidth={1.5} className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <VendorOnboardingDrawer
        open={drawerOpen}
        mode="create"
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}