import { Badge, type BadgeSize } from "@/components/ui";
import { EMPANELMENT_STATUS_META } from "@/lib/platformUsers";
import type { EmpanelmentStatus } from "@/types/platformUsers";

const EMPANELMENT_DESCRIPTIONS: Record<EmpanelmentStatus, string> = {
  ACTIVE: "Actively empanelled and eligible for new case invitations.",
  INACTIVE: "Temporarily inactive on the arbitration panel.",
  SUSPENDED: "Empanelment is suspended by registry administration.",
  PENDING: "Empanelment review or onboarding is pending.",
};

export function EmpanelmentBadge({
  status,
  size = "sm",
  className,
}: {
  status: EmpanelmentStatus;
  size?: BadgeSize;
  className?: string;
}) {
  const meta = EMPANELMENT_STATUS_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  return (
    <span title={EMPANELMENT_DESCRIPTIONS[status] ?? meta.label} className={className}>
      <Badge variant={meta.variant} size={size} dot>
        {meta.label}
      </Badge>
    </span>
  );
}