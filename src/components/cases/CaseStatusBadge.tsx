import { Badge, type BadgeSize } from "@/components/ui";
import { CASE_STATUS_META } from "@/lib/cases";
import type { CaseStatus } from "@/types/cases";

const STATUS_DESCRIPTIONS: Record<string, string> = {
  DRAFT: "Saved internally and not yet submitted for review.",
  SUBMITTED: "Submitted and waiting in the registry review queue.",
  UNDER_REVIEW: "Currently being reviewed by the registry.",
  RETURNED: "Returned to the filing party for updates or corrections.",
  REGISTERED: "Active proceeding with an assigned case docket number.",
  PAUSED: "Proceeding and SLA timers are temporarily on hold.",
  SETTLED: "Resolved and closed via mutual settlement.",
  WITHDRAWN: "Withdrawn and closed prior to final award.",
  REJECTED: "Rejected during registry review.",
  CLOSED: "Proceeding has concluded.",
  ARCHIVED: "Read-only archived case record.",
};

export function CaseStatusBadge({
  status,
  size = "sm",
  isPaused = false,
  className,
}: {
  status: CaseStatus;
  size?: BadgeSize;
  isPaused?: boolean;
  className?: string;
}) {
  const effectivePaused = isPaused && status === "REGISTERED";
  const meta = CASE_STATUS_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  const description = effectivePaused
    ? STATUS_DESCRIPTIONS.PAUSED
    : STATUS_DESCRIPTIONS[status] ?? meta.label;

  return (
    <span title={description} className={className}>
      <Badge variant={effectivePaused ? "warning" : meta.variant} size={size} dot>
        {effectivePaused ? "On Hold" : meta.label}
      </Badge>
    </span>
  );
}