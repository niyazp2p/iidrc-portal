import { Badge, type BadgeSize } from "@/components/ui";
import {
  getRollupBadgeVariant,
  STAGE_ACTION_META,
  STAGE_STATUS_META,
} from "@/lib/workflow";
import type { StageAction, StageStatus } from "@/types/workflow";

export function StageStatusBadge({
  status,
  size = "sm",
}: {
  status: StageStatus;
  size?: BadgeSize;
}) {
  const meta = STAGE_STATUS_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  return (
    <Badge variant={meta.variant} size={size} dot>
      {meta.label}
    </Badge>
  );
}

export function StageActionBadge({
  action,
  size = "sm",
}: {
  action: StageAction;
  size?: BadgeSize;
}) {
  const meta = STAGE_ACTION_META[action] ?? {
    label: action,
    variant: "neutral" as const,
  };
  return (
    <Badge variant={meta.variant} size={size}>
      {meta.label}
    </Badge>
  );
}

export function RollupBadge({
  label,
  size = "sm",
}: {
  label: string;
  size?: BadgeSize;
}) {
  return (
    <Badge variant={getRollupBadgeVariant(label)} size={size} dot>
      {label}
    </Badge>
  );
}