export type RoleCode =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "CASE_MANAGER"
  | "ARBITRATOR"
  | "CLAIMANT"
  | "RESPONDENT"
  | "COURIER_VENDOR";

export type RoleScope = "PLATFORM" | "CASE_PARTY";

export type UserStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "SUSPENDED"
  | "LOCKED"
  | "PENDING";

export type PermissionCode =
  // IAM & Security
  | "iam:users:create"
  | "iam:users:read"
  | "iam:users:status:update"
  | "iam:users:promote"
  | "iam:users:force_logout"
  | "iam:roles:manage"
  | "iam:delegations:manage"
  | "iam:password_resets:approve"
  | "audit:logs:read"
  // Staff & Platform Users
  | "staff:cm:create"
  | "staff:cm:read"
  | "staff:cm:update"
  | "staff:cm:monitor"
  | "users:arbitrators:manage"
  | "users:claimants:manage"
  // Leads & Cases
  | "leads:read"
  | "leads:convert"
  | "cases:create"
  | "cases:read:all"
  | "cases:read:assigned"
  | "cases:review"
  | "cases:assign:manager"
  | "cases:assign:arbitrator"
  | "cases:pause"
  | "cases:withdraw"
  | "cases:settle"
  | "cases:archive:read"
  | "cases:soft_delete:error_only"
  | "cases:export:csv"
  // Bulk Ingestion & Folders
  | "imports:template:read"
  | "imports:batch:upload"
  | "imports:batch:read"
  | "imports:batch:read:assigned"
  | "imports:batch:review:assigned"
  | "imports:row:edit"
  | "imports:batch:confirm"
  | "imports:batch:archive"
  | "imports:zip:upload"
  | "imports:folder:manage"
  | "imports:folder:read:assigned"
  | "imports:request:create"
  | "imports:request:read:own"
  | "imports:request:resubmit"
  // Client Org & Comms
  | "client:org:read"
  | "client:team:read"
  | "client:comms:read"
  | "client:comms:send"
  | "staff:comms:reply:assigned"
  // Workflow, Vault & Notices
  | "workflow:stage:progress"
  | "workflow:stage:override"
  | "workflow:stage08:skip"
  | "vault:docs:upload"
  | "vault:docs:read:shared"
  | "vault:docs:read:internal"
  | "vault:docs:verify"
  | "notices:send"
  | "notices:bulk:send"
  // Hearings, MIS & Invoicing
  | "hearings:manage"
  | "hearings:host"
  | "hearings:join"
  | "mis:reports:read"
  | "mis:reports:export"
  | "invoicing:manage"
  | "invoicing:override"
  // Courier Vendors & Physical Dispatch
  | "vendors:manage"
  | "vendors:read"
  | "courier:dispatch:assign"
  | "courier:dispatches:read:own"
  | "courier:dispatches:update:own"
  | "courier:pod:upload:own"
  | "courier:notice:download:own";

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string;
  staff_code: string | null;
  scope: RoleScope;
  status: UserStatus;
  roles: RoleCode[];
  primary_role?: RoleCode;
  permissions: PermissionCode[];
  delegated_permissions: PermissionCode[];
  effective_permissions: PermissionCode[];
  must_change_password: boolean;
  claimant_org_id: string | null;
  client_org_role?: string | null;
  client_org_is_active?: boolean;
  client_org_name?: string | null;
  client_org_code?: string | null;
  vendor_id?: string | null;
  vendor_is_active?: boolean;
  vendor_code?: string | null;
  vendor_name?: string | null;
  loan_id: string | null;
}