import { Badge, type BadgeSize } from "@/components/ui";
import {
  getRollupBadgeVariant,
  STAGE_ACTION_META,
  STAGE_STATUS_META,
} from "@/lib/workflow";
import type { StageAction, StageStatus } from "@/types/workflow";

const STAGE_STATUS_DESCRIPTIONS: Record<string, string> = {
  PENDING: "Not started yet.",
  IN_PROGRESS: "Currently active milestone.",
  COMPLETED: "Milestone finished and recorded.",
  SKIPPED: "Marked not applicable and bypassed.",
  OVERRIDDEN: "Updated directly via Super Admin override.",
};

const STAGE_ACTION_DESCRIPTIONS: Record<string, string> = {
  START: "Stage started.",
  COMPLETE: "Stage marked complete.",
  SKIP: "Optional stage skipped.",
  OVERRIDE: "Super Admin override applied.",
};

export function StageStatusBadge({
  status,
  size = "sm",
  className,
}: {
  status: StageStatus;
  size?: BadgeSize;
  className?: string;
}) {
  const meta = STAGE_STATUS_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  return (
    <span
      title={STAGE_STATUS_DESCRIPTIONS[status] ?? meta.label}
      className={className}
    >
      <Badge variant={meta.variant} size={size} dot>
        {meta.label}
      </Badge>
    </span>
  );
}

export function StageActionBadge({
  action,
  size = "sm",
  className,
}: {
  action: StageAction;
  size?: BadgeSize;
  className?: string;
}) {
  const meta = STAGE_ACTION_META[action] ?? {
    label: action,
    variant: "neutral" as const,
  };
  return (
    <span
      title={STAGE_ACTION_DESCRIPTIONS[action] ?? meta.label}
      className={className}
    >
      <Badge variant={meta.variant} size={size}>
        {meta.label}
      </Badge>
    </span>
  );
}

export function RollupBadge({
  label,
  size = "sm",
  className,
}: {
  label: string;
  size?: BadgeSize;
  className?: string;
}) {
  return (
    <span title={`Workflow status: ${label}`} className={className}>
      <Badge variant={getRollupBadgeVariant(label)} size={size} dot>
        {label}
      </Badge>
    </span>
  );
}