import { Badge, type BadgeSize, type BadgeVariant } from "@/components/ui";
import type { UserStatus } from "@/types/rbac";

export const USER_STATUS_META: Record<
  UserStatus,
  { label: string; variant: BadgeVariant; description: string }
> = {
  ACTIVE: {
    label: "Active",
    variant: "success",
    description: "Account is active and can sign in.",
  },
  INACTIVE: {
    label: "Inactive",
    variant: "neutral",
    description: "Account is deactivated and cannot sign in.",
  },
  SUSPENDED: {
    label: "Suspended",
    variant: "danger",
    description: "Account is temporarily suspended by an administrator.",
  },
  LOCKED: {
    label: "Locked",
    variant: "warning",
    description: "Account is locked due to security or sign-in restrictions.",
  },
  PENDING: {
    label: "Pending",
    variant: "info",
    description: "Account setup or activation is still pending.",
  },
};

export function UserStatusBadge({
  status,
  size = "sm",
  className,
}: {
  status: UserStatus;
  size?: BadgeSize;
  className?: string;
}) {
  const meta = USER_STATUS_META[status] ?? {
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