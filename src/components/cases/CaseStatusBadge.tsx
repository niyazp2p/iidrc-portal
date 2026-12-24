import { Badge, type BadgeSize } from "@/components/ui";
import { CASE_STATUS_META } from "@/lib/cases";
import type { CaseStatus } from "@/types/cases";

export function CaseStatusBadge({
  status,
  size = "sm",
  isPaused = false,
}: {
  status: CaseStatus;
  size?: BadgeSize;
  isPaused?: boolean;
}) {
  const meta = CASE_STATUS_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  return (
    <Badge
      variant={isPaused && status === "REGISTERED" ? "warning" : meta.variant}
      size={size}
      dot
    >
      {isPaused && status === "REGISTERED" ? "On Hold" : meta.label}
    </Badge>
  );
}