import { Badge, type BadgeSize, type BadgeVariant } from "@/components/ui";
import type { UserStatus } from "@/types/rbac";

export const USER_STATUS_META: Record<
  UserStatus,
  { label: string; variant: BadgeVariant }
> = {
  ACTIVE: { label: "Active", variant: "success" },
  INACTIVE: { label: "Inactive", variant: "neutral" },
  SUSPENDED: { label: "Suspended", variant: "danger" },
  LOCKED: { label: "Locked", variant: "warning" },
  PENDING: { label: "Pending", variant: "info" },
};

export function UserStatusBadge({
  status,
  size = "sm",
}: {
  status: UserStatus;
  size?: BadgeSize;
}) {
  const meta = USER_STATUS_META[status] ?? {
    label: status,
    variant: "neutral" as const,
  };
  return (
    <Badge variant={meta.variant} size={size} dot>
      {meta.label}
    </Badge>
  );
}