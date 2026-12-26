import { Badge, type BadgeSize, type BadgeVariant } from "@/components/ui";
import type { ArbitratorAssignmentStatus } from "@/types/arbitrators";

export const ARBITRATOR_ASSIGNMENT_META: Record<
  ArbitratorAssignmentStatus,
  { label: string; variant: BadgeVariant; description: string }
> = {
  INVITED: {
    label: "Invited",
    variant: "info",
    description: "Waiting for the arbitrator to accept or decline.",
  },
  ACCEPTED: {
    label: "Accepted",
    variant: "gold",
    description: "Arbitrator accepted the invitation.",
  },
  DECLINED: {
    label: "Declined",
    variant: "neutral",
    description: "Arbitrator declined this assignment.",
  },
  RECUSED: {
    label: "Recused",
    variant: "warning",
    description: "Arbitrator stepped down from this proceeding.",
  },
  REMOVED: {
    label: "Removed",
    variant: "danger",
    description: "Assignment was removed by registry administration.",
  },
};

export function ArbitratorAssignmentBadge({
  status,
  size = "sm",
  className,
}: {
  status: ArbitratorAssignmentStatus;
  size?: BadgeSize;
  className?: string;
}) {
  const meta = ARBITRATOR_ASSIGNMENT_META[status] ?? {
    label: status,
    variant: "neutral" as const,
    description: status,
  };
  return (
    <span title={meta.description} className={className}>
      <Badge variant={meta.variant} size={size} dot>
        {meta.label}
      </Badge>
    </span>
  );
}