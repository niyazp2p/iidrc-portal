import { Badge, type BadgeSize } from "@/components/ui";
import {
  CLIENT_ORG_TYPE_LABELS,
  CLIENT_ORG_TYPE_VARIANTS,
} from "@/lib/platformUsers";
import type { ClientOrgType } from "@/types/platformUsers";

export function OrgTypeBadge({
  orgType,
  size = "sm",
}: {
  orgType: ClientOrgType;
  size?: BadgeSize;
}) {
  return (
    <Badge
      variant={CLIENT_ORG_TYPE_VARIANTS[orgType] ?? "neutral"}
      size={size}
    >
      {CLIENT_ORG_TYPE_LABELS[orgType] ?? orgType}
    </Badge>
  );
}