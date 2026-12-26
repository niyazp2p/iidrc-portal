"use client";

import Link from "next/link";
import { ArrowUpRight, Lock, ShieldCheck } from "lucide-react";
import { AlertBanner, Badge, Skeleton } from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { ArbitratorAssignmentBadge } from "@/components/arbitrators/ArbitratorAssignmentBadge";
import { useArbitratorAssignments } from "@/hooks/useArbitrators";
import { formatISTDate } from "@/lib/utils";
import type { ArbitratorWorkloadItem } from "@/types/arbitrators";

export interface ArbitratorAssignmentsDrawerProps {
  open: boolean;
  arbitrator: ArbitratorWorkloadItem | null;
  onClose: () => void;
}

export function ArbitratorAssignmentsDrawer({
  open,
  arbitrator,
  onClose,
}: ArbitratorAssignmentsDrawerProps) {
  const { data = [], isLoading, error } = useArbitratorAssignments(
    arbitrator?.user_id ?? "",
    open && Boolean(arbitrator?.user_id)
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="drawer"
      title={arbitrator ? `${arbitrator.full_name} — Assignments` : "Assignments"}
      subtitle={
        arbitrator
          ? `${arbitrator.staff_code ?? "ARB"} · ${arbitrator.active_load} / ${arbitrator.max_active_cases} active load (${arbitrator.utilization_pct}%)`
          : undefined
      }
    >
      {!arbitrator ? null : isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : error ? (
        <AlertBanner
          variant="error"
          title="Could not load assignments"
          message={error instanceof Error ? error.message : "Please try again."}
        />
      ) : data.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-canvas/60 px-4 py-10 text-center text-xs text-ink-muted">
          No case assignments recorded yet for this arbitrator.
        </div>
      ) : (
        <div className="space-y-2.5">
          {data.map((row) => (
            <div
              key={row.assignment_id}
              className="rounded-xl border border-border bg-surface p-3.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-semibold text-ink">
                    {row.case_no ?? "Unnumbered Case"}
                  </p>
                  <p className="mt-0.5 font-medium text-ink">{row.title}</p>
                </div>
                <ArbitratorAssignmentBadge status={row.status} />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11px] text-ink-muted">
                <div className="flex flex-wrap items-center gap-2">
                  {row.vault_unlocked ? (
                    <Badge variant="success" size="sm">
                      <ShieldCheck className="h-3 w-3" />
                      <span>Vault unlocked</span>
                    </Badge>
                  ) : (
                    <Badge variant="warning" size="sm">
                      <Lock className="h-3 w-3" />
                      <span>Sec. 12(1) pending</span>
                    </Badge>
                  )}
                  {row.expertise_matched && <span>· {row.expertise_matched}</span>}
                </div>

                <Link
                  href={`/cases/${row.case_id}`}
                  className="inline-flex items-center gap-1 font-semibold text-gold-hover hover:underline"
                >
                  <span>Open case</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {row.declaration_signed_at && (
                <p className="mt-1.5 text-[10.5px] tabular-nums text-ink-muted">
                  Declaration signed: {formatISTDate(row.declaration_signed_at)}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}