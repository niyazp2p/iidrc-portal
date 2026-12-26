"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Lock, ShieldCheck } from "lucide-react";
import { ArbitratorAssignmentBadge } from "@/components/arbitrators/ArbitratorAssignmentBadge";
import { ArbitratorDetailClient } from "@/app/(dashboard)/platform-users/arbitrators/[userId]/ArbitratorDetailClient";
import { AlertBanner, Badge, Skeleton } from "@/components/ui";
import { useArbitratorAssignments } from "@/hooks/useArbitrators";
import { formatISTDate } from "@/lib/utils";

export function ArbitratorTrackerDetailClient({ userId }: { userId: string }) {
  const { data: assignments = [], isLoading, error } = useArbitratorAssignments(userId);

  return (
    <div className="space-y-6">
      <Link
        href="/arbitrators"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Arbitrator Tracker</span>
      </Link>

      <ArbitratorDetailClient userId={userId} />

      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Assigned Cases</h2>
            <p className="text-xs text-ink-muted">
              Panel allocations, Section 12(1) disclosure status, and Vault unlock state.
            </p>
          </div>
          <Badge variant="neutral" size="sm">
            {assignments.length} total
          </Badge>
        </div>

        {isLoading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div className="p-5">
            <AlertBanner
              variant="error"
              title="Could not load assignments"
              message={error instanceof Error ? error.message : "Please try again."}
            />
          </div>
        ) : assignments.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-ink-muted">
            No cases assigned to this arbitrator yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Case</th>
                  <th className="px-4 py-3">Assignment</th>
                  <th className="px-4 py-3">Sec. 12(1) Vault</th>
                  <th className="px-4 py-3">Signed At</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {assignments.map((row) => (
                  <tr key={row.assignment_id} className="hover:bg-canvas/60">
                    <td className="px-5 py-3">
                      <p className="font-mono text-[11px] font-semibold text-ink">
                        {row.case_no ?? "Draft"}
                      </p>
                      <p className="text-ink-muted">{row.title}</p>
                    </td>
                    <td className="px-4 py-3">
                      <ArbitratorAssignmentBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3">
                      {row.vault_unlocked ? (
                        <Badge variant="success" size="sm">
                          <ShieldCheck className="h-3 w-3" />
                          <span>Unlocked</span>
                        </Badge>
                      ) : (
                        <Badge variant="warning" size="sm">
                          <Lock className="h-3 w-3" />
                          <span>Locked</span>
                        </Badge>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-ink-muted">
                      {formatISTDate(row.declaration_signed_at)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/cases/${row.case_id}`}
                        className="inline-flex items-center gap-1 font-semibold text-gold-hover hover:underline"
                      >
                        <span>Case</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}