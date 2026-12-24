import { Badge, type BadgeSize, type BadgeVariant } from "@/components/ui";
import type { ArbitratorAssignmentStatus } from "@/types/arbitrators";

export const ARBITRATOR_ASSIGNMENT_META: Record<
  ArbitratorAssignmentStatus,
  { label: string; variant: BadgeVariant }
> = {
  INVITED: { label: "Invited", variant: "info" },
  ACCEPTED: { label: "Accepted", variant: "gold" },
  DECLINED: { label: "Declined", variant: "neutral" },
  RECUSED: { label: "Recused", variant: "warning" },
  REMOVED: { label: "Removed", variant: "danger" },
};

export function ArbitratorAssignmentBadge({
  status,
  size = "sm",
}: {
  status: ArbitratorAssignmentStatus;
  size?: BadgeSize;
}) {
  const meta = ARBITRATOR_ASSIGNMENT_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  return (
    <Badge variant={meta.variant} size={size} dot>
      {meta.label}
    </Badge>
  );
}