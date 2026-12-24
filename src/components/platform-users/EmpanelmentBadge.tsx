import { Badge, type BadgeSize } from "@/components/ui";
import { EMPANELMENT_STATUS_META } from "@/lib/platformUsers";
import type { EmpanelmentStatus } from "@/types/platformUsers";

export function EmpanelmentBadge({
  status,
  size = "sm",
}: {
  status: EmpanelmentStatus;
  size?: BadgeSize;
}) {
  const meta = EMPANELMENT_STATUS_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  return (
    <Badge variant={meta.variant} size={size} dot>
      {meta.label}
    </Badge>
  );
}