"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { AlertBanner, Badge, Button, Skeleton } from "@/components/ui";
import { UserStatusBadge } from "@/components/case-managers/UserStatusBadge";
import { ArbitratorFormDrawer } from "@/components/platform-users/ArbitratorFormDrawer";
import { EmpanelmentBadge } from "@/components/platform-users/EmpanelmentBadge";
import { useArbitratorDetail } from "@/hooks/usePlatformUsers";
import { parseApiError } from "@/lib/api/errors";
import { getInitials } from "@/lib/navigation";
import { formatIST, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

export function ArbitratorDetailClient({ userId }: { userId: string }) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canManage = hasPermission("users:arbitrators:manage");

  const [editOpen, setEditOpen] = useState(false);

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
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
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
              className="font-medium underline cursor-pointer"
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }

  const subtitleParts = [
    arb.qualification,
    [arb.city, arb.state].filter(Boolean).join(", "),
    arb.email,
    arb.phone,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          href="/platform-users?tab=arbitrators"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to arbitrators</span>
        </Link>

        {/* Profile Header */}
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="flex min-w-0 items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111214] text-sm font-semibold text-[#F5F4F0]">
                  {getInitials(arb.full_name)}
                </span>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-xl font-medium tracking-[-0.02em] text-ink sm:text-[24px]">
                      {arb.full_name}
                    </h2>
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

                  {subtitleParts.length > 0 && (
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {subtitleParts.join(" · ")}
                    </p>
                  )}
                </div>
              </div>

              <Button
                size="sm"
                onClick={() => setEditOpen(true)}
                className="self-start lg:self-auto"
              >
                <Pencil strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Edit profile</span>
              </Button>
            </div>
          </div>
        </section>
      </div>

      {/* Credentials & Panel Sheet */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h3 className="text-sm font-semibold tracking-[-0.01em] text-ink">
            Panel credentials &amp; expertise
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-8 p-5 sm:p-6 lg:grid-cols-12">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-xs sm:grid-cols-2 lg:col-span-7">
            <div>
              <dt className="text-ink-muted">Panel ID</dt>
              <dd className="mt-1 font-mono font-medium text-ink">
                {arb.staff_code ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Account ID (users.id)</dt>
              <dd className="mt-1 break-all font-mono text-[11px] text-ink">
                {arb.user_id}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Qualification</dt>
              <dd className="mt-1 font-medium text-ink">
                {arb.qualification ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Bar Council No.</dt>
              <dd className="mt-1 font-mono font-medium text-ink">
                {arb.bar_council_no ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Experience</dt>
              <dd className="mt-1 font-medium tabular-nums text-ink">
                {arb.years_experience !== null &&
                arb.years_experience !== undefined
                  ? `${arb.years_experience} years`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Max active cases</dt>
              <dd className="mt-1 font-medium tabular-nums text-ink">
                {arb.max_active_cases}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Last sign-in</dt>
              <dd className="mt-1 font-medium text-ink">
                {arb.last_login_at ? formatIST(arb.last_login_at) : "Never"}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Empanelled on</dt>
              <dd className="mt-1 font-medium tabular-nums text-ink">
                {formatISTDate(arb.created_at)}
              </dd>
            </div>
          </dl>

          <div className="space-y-6 border-t border-border/80 pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
            <div>
              <h4 className="text-xs font-semibold text-ink">Expertise tags</h4>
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
              <h4 className="text-xs font-semibold text-ink">Languages</h4>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {arb.languages.map((lang) => (
                  <Badge key={lang} variant="neutral" size="sm">
                    {lang}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-ink">Bio</h4>
              <p className="mt-2 whitespace-pre-line rounded-xl border border-border bg-canvas/55 px-4 py-3 text-xs leading-relaxed text-ink-muted">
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