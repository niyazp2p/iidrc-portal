"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Mail,
  MapPin,
  Pencil,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import { ArbitratorFormDrawer } from "@/components/platform-users/ArbitratorFormDrawer";
import { EmpanelmentBadge } from "@/components/platform-users/EmpanelmentBadge";
import { useArbitratorDetail } from "@/hooks/usePlatformUsers";
import { parseApiError } from "@/lib/api/errors";
import { getInitials } from "@/lib/navigation";
import { cn, formatIST, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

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

export function ArbitratorDetailClient({ userId }: { userId: string }) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canManage = hasPermission("users:arbitrators:manage");

  const [editOpen, setEditOpen] = useState(false);
  const [showTechId, setShowTechId] = useState(false);

  const {
    data: arb,
    isLoading,
    error,
    refetch,
  } = useArbitratorDetail(userId, canManage);

  if (!canManage) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to view arbitrator profiles.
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

  if (error || !arb) {
    const apiErr = error ? parseApiError(error) : null;
    return (
      <div className="space-y-4">
        <Link
          href="/platform-users?tab=arbitrators"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to arbitrators</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Arbitrator unavailable"
          message={apiErr?.message ?? "This arbitrator profile could not be found."}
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

  const locationLine = [arb.city, arb.state].filter(Boolean).join(", ");

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          href="/platform-users?tab=arbitrators"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to arbitrators</span>
        </Link>

        {/* Profile Header */}
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="flex min-w-0 items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111214] text-sm font-semibold text-white">
                  {getInitials(arb.full_name)}
                </span>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="truncate text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">
                      {arb.full_name}
                    </h1>
                    <EmpanelmentBadge status={arb.empanelment_status} />
                    <UserStatusBadge status={arb.user_status} />
                    {!arb.is_active && (
                      <Badge variant="neutral" size="sm">
                        Hidden from panel
                      </Badge>
                    )}
                    {arb.staff_code && (
                      <Badge variant="neutral" size="sm">
                        <span className="font-mono">{arb.staff_code}</span>
                      </Badge>
                    )}
                    {arb.must_change_password && (
                      <Badge variant="info" size="sm">
                        Password reset pending
                      </Badge>
                    )}
                  </div>

                  {arb.qualification && (
                    <p className="text-xs font-medium text-ink-muted">
                      {arb.qualification}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                    {locationLine && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin strokeWidth={1.55} className="h-3.5 w-3.5" />
                        <span>{locationLine}</span>
                      </span>
                    )}
                    {arb.email && (
                      <a
                        href={`mailto:${arb.email}`}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"
                      >
                        <Mail strokeWidth={1.55} className="h-3.5 w-3.5" />
                        <span>{arb.email}</span>
                      </a>
                    )}
                    {arb.phone && (
                      <a
                        href={`tel:${arb.phone}`}
                        className="inline-flex items-center gap-1.5 tabular-nums transition-colors hover:text-ink"
                      >
                        <Phone strokeWidth={1.55} className="h-3.5 w-3.5" />
                        <span>{arb.phone}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <Button
                size="sm"
                onClick={() => setEditOpen(true)}
                className="shrink-0 self-start lg:self-auto"
              >
                <Pencil strokeWidth={1.6} className="h-3.5 w-3.5" />
                <span>Edit profile</span>
              </Button>
            </div>

            {/* 4-Metric Summary Strip */}
            <dl className="mt-6 grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-canvas/55 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Experience
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {arb.years_experience !== null &&
                  arb.years_experience !== undefined
                    ? `${arb.years_experience} yrs`
                    : "—"}
                </dd>
              </div>
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Max active cases
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {arb.max_active_cases}
                </dd>
              </div>
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Empanelled on
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {formatISTDate(arb.created_at)}
                </dd>
              </div>
              <div className="p-3.5 sm:p-4">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Last sign-in
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                  {arb.last_login_at ? formatISTDate(arb.last_login_at) : "Never"}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      {/* Credentials & Panel Sheet */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink">
            Panel credentials &amp; expertise
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-8 p-5 sm:p-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Panel ID
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-mono font-semibold text-ink">
                  <span>{arb.staff_code ?? "—"}</span>
                  {arb.staff_code && (
                    <CopyChip value={arb.staff_code} label="Copy panel ID" />
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Email
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-ink">
                  <span className="truncate">{arb.email ?? "—"}</span>
                  {arb.email && (
                    <CopyChip value={arb.email} label="Copy email" />
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Qualification
                </dt>
                <dd className="mt-1 font-medium text-ink">
                  {arb.qualification ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Bar Council No.
                </dt>
                <dd className="mt-1 font-mono font-medium text-ink">
                  {arb.bar_council_no ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Location
                </dt>
                <dd className="mt-1 font-medium text-ink">
                  {locationLine || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Last sign-in (IST)
                </dt>
                <dd className="mt-1 font-medium tabular-nums text-ink">
                  {arb.last_login_at
                    ? formatIST(arb.last_login_at)
                    : "No sign-in yet"}
                </dd>
              </div>
            </dl>

            {/* Collapsible Technical Reference */}
            <div className="rounded-xl border border-border bg-canvas/50">
              <button
                type="button"
                onClick={() => setShowTechId((v) => !v)}
                aria-expanded={showTechId}
                className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink cursor-pointer"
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 px-4 py-2.5 text-[11px]">
                  <span className="min-w-0 truncate font-mono text-ink-muted">
                    Account ID: {arb.user_id}
                  </span>
                  <CopyChip value={arb.user_id} label="Copy account ID" />
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6 border-t border-border/80 pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Expertise tags
              </h3>
              {arb.expertise_tags.length === 0 ? (
                <p className="mt-2 text-xs text-ink-muted">
                  No expertise tags added yet.
                </p>
              ) : (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {arb.expertise_tags.map((tag) => (
                    <Badge key={tag} variant="gold" size="sm">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Languages
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {arb.languages.map((lang) => (
                  <Badge key={lang} variant="neutral" size="sm">
                    {lang}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Biography
              </h3>
              <p className="mt-2 whitespace-pre-line rounded-xl border border-border bg-canvas/60 px-4 py-3 text-xs leading-relaxed text-ink">
                {arb.bio ?? "No biography recorded."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <ArbitratorFormDrawer
        open={editOpen}
        mode="edit"
        initial={arb}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}