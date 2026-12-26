import { Badge, type BadgeSize } from "@/components/ui";
import {
  CLIENT_ORG_TYPE_LABELS,
  CLIENT_ORG_TYPE_VARIANTS,
} from "@/lib/platformUsers";
import type { ClientOrgType } from "@/types/platformUsers";

const ORG_TYPE_DESCRIPTIONS: Record<ClientOrgType, string> = {
  NBFC: "Non-Banking Financial Company",
  BANK: "Scheduled or Cooperative Bank",
  MSME: "Micro, Small & Medium Enterprise",
  FINTECH: "Financial Technology Lender / Platform",
  CORPORATE: "Corporate Entity",
  OTHER: "Other Institutional Claimant",
};

export function OrgTypeBadge({
  orgType,
  size = "sm",
  className,
}: {
  orgType: ClientOrgType;
  size?: BadgeSize;
  className?: string;
}) {
  const label = CLIENT_ORG_TYPE_LABELS[orgType] ?? orgType;
  return (
    <span title={ORG_TYPE_DESCRIPTIONS[orgType] ?? label} className={className}>
      <Badge variant={CLIENT_ORG_TYPE_VARIANTS[orgType] ?? "neutral"} size={size}>
        {label}
      </Badge>
    </span>
  );
}