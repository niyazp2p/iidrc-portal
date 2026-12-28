import type { LucideIcon } from "lucide-react";
import {
  BarChart2,
  Briefcase,
  Building2Icon,
  Calendar,
  Inbox,
  LayoutGrid,
  Receipt,
  Scale3DIcon,
  ScrollText,
  Send,
  TableProperties,
  Truck,
  User2Icon,
  Users,
} from "lucide-react";
import type { BadgeVariant } from "@/components/ui";
import type { JobStatus } from "@/types/jobs";
import type { PermissionCode, RoleCode, UserProfile } from "@/types/rbac";

const UUID_LIKE_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Overview",
  cases: "Cases",
  "review-queue": "Review Queue",
  new: "New Case",
  imports: "Bulk Cases",
  "bulk-notices": "Bulk Notices",
  folders: "Folders",
  vendors: "Courier Vendors",
  vendor: "Vendor Portal",
  "case-managers": "Case Managers",
  team: "Team Workload",
  "platform-users": "Platform Users",
  orgs: "Organizations",
  arbitrators: "Arbitrators",
  leads: "Inquiries",
  hearings: "Hearings",
  mis: "Reports",
  billing: "Billing",
  users: "Users & Staff",
  audit: "Audit Log",
};

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  group: "Workspace" | "Operations" | "Administration";
  description: string;
  anyPermission?: PermissionCode[];
  ready: boolean;
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  CASE_MANAGER: "Case Manager",
  ARBITRATOR: "Arbitrator",
  CLAIMANT: "Claimant",
  RESPONDENT: "Borrower",
  COURIER_VENDOR: "Courier Vendor",
};

export const ROLE_BADGE_VARIANTS: Record<RoleCode, BadgeVariant> = {
  SUPER_ADMIN: "dark",
  ADMIN: "gold",
  CASE_MANAGER: "info",
  ARBITRATOR: "gold",
  CLAIMANT: "neutral",
  RESPONDENT: "neutral",
  COURIER_VENDOR: "info",
};

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Overview",
    href: "/dashboard",
    icon: LayoutGrid,
    group: "Workspace",
    description: "Workspace summary and account status",
    ready: true,
  },
  {
    id: "cases",
    label: "Cases",
    href: "/cases",
    icon: Briefcase,
    group: "Workspace",
    description: "Case dockets, review queue, and stage tracking",
    anyPermission: ["cases:read:all", "cases:read:assigned"],
    ready: true,
  },
  {
    id: "case-managers",
    label: "Case Managers",
    href: "/case-managers",
    icon: User2Icon,
    group: "Administration",
    description: "Directory, capacity limits, and team workload",
    anyPermission: ["staff:cm:read", "staff:cm:monitor"],
    ready: true,
  },
  {
    id: "leads",
    label: "Inquiries",
    href: "/leads",
    icon: Inbox,
    group: "Workspace",
    description: "Website inquiries ready to convert into cases",
    anyPermission: ["leads:read"],
    ready: false,
  },
  {
    id: "hearings",
    label: "Hearings",
    href: "/hearings",
    icon: Calendar,
    group: "Workspace",
    description: "Virtual hearing schedule and attendance logs",
    anyPermission: ["hearings:manage", "hearings:join"],
    ready: false,
  },
  {
    id: "imports",
    label: "Bulk Cases",
    href: "/imports",
    icon: TableProperties,
    group: "Operations",
    description: "Excel and CSV imports with document ZIP matching",
    anyPermission: [
      "imports:batch:read",
      "imports:batch:read:assigned",
      "imports:batch:upload",
      "imports:request:read:own",
      "imports:request:create",
    ],
    ready: true,
  },
  {
    id: "bulk-notices",
    label: "Bulk Notices",
    href: "/bulk-notices",
    icon: Send,
    group: "Operations",
    description:
      "Split bulk mail-merge PDFs, verify loan IDs, and dispatch stage notices",
    anyPermission: ["notices:bulk:send"],
    ready: true,
  },
  {
    id: "vendors",
    label: "Courier Vendors",
    href: "/vendors",
    icon: Truck,
    group: "Operations",
    description: "Onboarded notice couriers, KYC compliance, and POD tracking",
    anyPermission: ["vendors:read", "vendors:manage"],
    ready: true,
  },
  {
    id: "mis",
    label: "Reports",
    href: "/mis",
    icon: BarChart2,
    group: "Operations",
    description: "Custom date MIS dashboards and CSV exports",
    anyPermission: ["mis:reports:read"],
    ready: false,
  },
  {
    id: "billing",
    label: "Billing",
    href: "/billing",
    icon: Receipt,
    group: "Operations",
    description: "Fee invoices, GST records, and payment locks",
    anyPermission: ["invoicing:manage"],
    ready: false,
  },
  {
    id: "platform-users",
    label: "Platform Users",
    href: "/platform-users",
    icon: Building2Icon,
    group: "Administration",
    description: "Client organizations, arbitrators, and borrowers",
    anyPermission: [
      "users:claimants:manage",
      "users:arbitrators:manage",
      "cases:read:all",
    ],
    ready: true,
  },
  {
    id: "arbitrator-tracker",
    label: "Arbitrator Tracker",
    href: "/arbitrators",
    icon: Scale3DIcon,
    group: "Administration",
    description:
      "Panel utilization, Section 12(1) disclosures, and assignment counts",
    anyPermission: ["users:arbitrators:manage"],
    ready: true,
  },
  {
    id: "users",
    label: "Users & Staff",
    href: "/users",
    icon: Users,
    group: "Administration",
    description: "Staff provisioning, promotions, and reset approvals",
    anyPermission: [
      "iam:users:read",
      "staff:cm:read",
      "users:arbitrators:manage",
      "users:claimants:manage",
      "iam:password_resets:approve",
    ],
    ready: false,
  },
  {
    id: "audit",
    label: "Audit Log",
    href: "/audit",
    icon: ScrollText,
    group: "Administration",
    description: "Immutable activity history and chain verifier",
    anyPermission: ["audit:logs:read"],
    ready: false,
  },
];

export const JOB_VIEW_PERMISSIONS: PermissionCode[] = [
  "audit:logs:read",
  "imports:batch:read",
  "imports:batch:read:assigned",
  "cases:read:all",
];

export const JOB_TYPE_LABELS: Record<string, string> = {
  SYSTEM_PING: "System check",
  REAP_STALE_JOBS: "Stale task cleanup",
  TEMP_CLEANUP: "Temp file cleanup",
  EMAIL_SEND: "Email notification",
  NOTICE_DISPATCH: "Notice dispatch",
  BULK_NOTICE_DISPATCH: "Bulk notice batch",
  BULK_NOTICE_SPLIT: "Bulk PDF split & verify",
  BULK_NOTICE_PDF_DISPATCH: "Bulk notice PDF dispatch",
  IMPORT_PARSE: "Spreadsheet validation",
  IMPORT_CONFIRM: "Case creation batch",
  ZIP_INGEST: "Document ZIP match",
  VAULT_INTEGRITY_VERIFY: "Vault integrity check",
  INVOICE_PDF_GEN: "Invoice document",
  MIS_EXPORT: "MIS report export",
  SCHED_SOD_FOLLOWUPS: "Defence follow-ups",
  SCHED_HEARING_REMINDERS: "Hearing reminders",
  SCHED_OVERDUE_INVOICES: "Overdue invoice check",
  SCHED_WEEKLY_MIS: "Weekly client report",
};

export const JOB_STATUS_BADGE: Record<
  JobStatus,
  { label: string; variant: BadgeVariant }
> = {
  QUEUED: { label: "Queued", variant: "neutral" },
  RUNNING: { label: "Running", variant: "gold" },
  PARTIAL: { label: "Partial", variant: "warning" },
  COMPLETED: { label: "Done", variant: "success" },
  FAILED: { label: "Failed", variant: "danger" },
};

export function formatJobType(jobType: string): string {
  return (
    JOB_TYPE_LABELS[jobType] ??
    jobType
      .toLowerCase()
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getNavGroupsForUser(
  user: UserProfile,
  hasAnyPermission: (...perms: PermissionCode[]) => boolean
) {
  const allowed = DASHBOARD_NAV_ITEMS.filter((item) => {
    if (!item.anyPermission || item.anyPermission.length === 0) return true;
    return hasAnyPermission(...item.anyPermission);
  });

  const groups: Array<{ title: NavItem["group"]; items: NavItem[] }> = [];
  const order: NavItem["group"][] = [
    "Workspace",
    "Operations",
    "Administration",
  ];

  for (const title of order) {
    const items = allowed.filter((item) => item.group === title);
    if (items.length > 0) {
      groups.push({ title, items });
    }
  }

  void user;
  return groups;
}

export function getBreadcrumbsForPath(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  if (
    segments.length === 0 ||
    (segments.length === 1 && segments[0] === "dashboard")
  ) {
    return [{ label: "Overview" }];
  }

  const crumbs: BreadcrumbItem[] = [];
  let acc = "";

  segments.forEach((seg, idx) => {
    acc += `/${seg}`;
    const isLast = idx === segments.length - 1;
    let label = SEGMENT_LABELS[seg];

    if (!label) {
      if (UUID_LIKE_RE.test(seg)) {
        const prev = segments[idx - 1];
        if (prev === "imports") label = "Import Batch";
        else if (prev === "bulk-notices") label = "Notice Batch";
        else if (prev === "folders") label = "Bulk Folder";
        else if (prev === "cases") label = "Case Detail";
        else if (prev === "vendors") label = "Vendor Detail";
        else if (prev === "orgs") label = "Organization";
        else if (prev === "arbitrators") label = "Arbitrator";
        else if (prev === "case-managers") label = "Case Manager";
        else label = "Detail";
      } else {
        label = seg
          .split("-")
          .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
          .join(" ");
      }
    }

    crumbs.push(isLast ? { label } : { label, href: acc });
  });

  return crumbs;
}

export function getPageTitleForPath(pathname: string): string {
  if (pathname.startsWith("/panel")) return "Neutral Panel";
  if (pathname.startsWith("/portal")) return "Case Portal";
  if (pathname.startsWith("/vendors/")) return "Vendor Detail";
  if (pathname === "/vendors") return "Courier Vendors";
  if (pathname.startsWith("/vendor")) return "Vendor Portal";
  if (pathname === "/cases/new") return "New Case";
  if (pathname === "/cases/review-queue") return "Review Queue";
  if (pathname.startsWith("/cases/")) return "Case Detail";
  if (pathname === "/case-managers/team") return "Team Workload";
  if (pathname.startsWith("/case-managers/")) return "Case Manager";
  if (pathname.startsWith("/platform-users/orgs/")) return "Organization";
  if (pathname.startsWith("/platform-users/arbitrators/")) return "Arbitrator";
  if (pathname.startsWith("/platform-users")) return "Platform Users";
  if (pathname === "/imports") return "Bulk Cases";
  if (pathname.startsWith("/imports/folders/")) return "Bulk Folder";
  if (pathname.startsWith("/imports/")) return "Import Batch";
  if (pathname === "/bulk-notices") return "Bulk Notices";
  if (pathname.startsWith("/bulk-notices/")) return "Notice Batch";
  const match = DASHBOARD_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match?.label ?? "Overview";
}