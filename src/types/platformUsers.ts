import type { RoleScope, UserStatus } from "./rbac";

export type ClientOrgType =
  | "NBFC"
  | "BANK"
  | "MSME"
  | "FINTECH"
  | "CORPORATE"
  | "OTHER";

export type ClientOrgRole =
  | "CLIENT_ADMIN"
  | "CLIENT_OPERATOR"
  | "CLIENT_VIEWER";

export type EmpanelmentStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING";

// ---------------------------------------------------------------------------
// Claimant Organizations
// ---------------------------------------------------------------------------

export interface ClientOrgCreateRequest {
  code: string;
  name: string;
  org_type: ClientOrgType;
  gstin?: string | null;
  pan?: string | null;
  cin?: string | null;
  registered_address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  primary_contact_name?: string | null;
  primary_contact_email?: string | null;
  primary_contact_phone?: string | null;
  serial_prefix?: string | null;
  mis_recipient_emails?: string[];
}

export interface ClientOrgUpdateRequest {
  name?: string;
  org_type?: ClientOrgType;
  gstin?: string | null;
  pan?: string | null;
  cin?: string | null;
  registered_address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  primary_contact_name?: string | null;
  primary_contact_email?: string | null;
  primary_contact_phone?: string | null;
  serial_prefix?: string | null;
  mis_recipient_emails?: string[];
  is_active?: boolean;
}

export interface ClientOrgUserBrief {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  staff_code: string | null;
  client_org_role?: ClientOrgRole | null;
  status: UserStatus;
  last_login_at: string | null;
  created_at: string;
}

export interface ClientOrgItem {
  id: string;
  code: string;
  name: string;
  org_type: ClientOrgType;
  gstin: string | null;
  pan: string | null;
  cin: string | null;
  city: string | null;
  state: string | null;
  primary_contact_name: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
  serial_prefix: string | null;
  is_active: boolean;
  user_count: number;
  case_count: number;
  created_at: string;
  updated_at: string;
}

export interface ClientOrgDetailResponse extends ClientOrgItem {
  registered_address: string | null;
  pincode: string | null;
  mis_recipient_emails: string[];
  created_by_id: string | null;
  users: ClientOrgUserBrief[];
}

export interface ClientOrgListResponse {
  items: ClientOrgItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface ClientOrgListParams {
  search?: string;
  org_type?: ClientOrgType;
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

export interface ClaimantOrgUserAttachRequest {
  /** Link mode: send only existing_user_id. */
  existing_user_id?: string;
  /** Provision mode: send email + full_name (+ optional phone/password/role). */
  email?: string;
  full_name?: string;
  phone?: string | null;
  password?: string;
  client_org_role?: ClientOrgRole;
}

export interface ClaimantOrgUserAttachResponse {
  user_id: string;
  claimant_org_id: string;
  email: string | null;
  full_name: string;
  staff_code: string | null;
  client_org_role?: ClientOrgRole | null;
  scope: RoleScope;
  status: UserStatus;
  roles: string[];
  created_new: boolean;
  email_queued: boolean;
  debug_temporary_password?: string;
  message: string;
}

export interface ClaimantOrgUserUpdateRequest {
  client_org_role?: ClientOrgRole;
  status?: Extract<UserStatus, "ACTIVE" | "INACTIVE" | "SUSPENDED">;
  unlink?: boolean;
  reason?: string | null;
}

export interface ClaimantOrgUserUpdateResponse {
  org_id: string;
  user_id: string;
  staff_code: string | null;
  email: string | null;
  full_name: string;
  client_org_role: ClientOrgRole | null;
  status: UserStatus;
  unlinked: boolean;
  sessions_revoked: number;
  message: string;
}

// ---------------------------------------------------------------------------
// Client Self-Service Portal (/api/v1/client/me/*)
// ---------------------------------------------------------------------------

export interface ClientAssignedManagerBrief {
  user_id: string;
  full_name: string;
  staff_code: string | null;
  email: string | null;
  phone: string | null;
  department: string | null;
  designation: string | null;
  active_case_count: number;
}

export interface ClientSelfOrgResponse {
  id: string;
  code: string;
  name: string;
  org_type: ClientOrgType | string;
  gstin: string | null;
  city: string | null;
  state: string | null;
  is_active: boolean;
  my_client_org_role: ClientOrgRole | null;
  total_cases: number;
  active_cases: number;
  active_folders: number;
  pending_bulk_requests: number;
  assigned_case_managers: ClientAssignedManagerBrief[];
}

export interface ClientTeamMemberItem {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  staff_code: string | null;
  client_org_role: ClientOrgRole | null;
  status: UserStatus;
  last_login_at: string | null;
  created_at: string;
}

export interface ClientTeamListResponse {
  org_id: string;
  org_code: string;
  org_name: string;
  items: ClientTeamMemberItem[];
  total: number;
}

// ---------------------------------------------------------------------------
// Arbitrators
// ---------------------------------------------------------------------------

export interface ArbitratorCreateRequest {
  email: string;
  full_name: string;
  phone?: string | null;
  /** Omit when auto-generating a temporary password on the server. */
  password?: string;
  expertise_tags?: string[];
  qualification?: string | null;
  bar_council_no?: string | null;
  years_experience?: number | null;
  city?: string | null;
  state?: string | null;
  languages?: string[];
  bio?: string | null;
  empanelment_status?: EmpanelmentStatus;
  max_active_cases?: number;
}

export interface ArbitratorUpdateRequest {
  full_name?: string;
  phone?: string | null;
  expertise_tags?: string[];
  qualification?: string | null;
  bar_council_no?: string | null;
  years_experience?: number | null;
  city?: string | null;
  state?: string | null;
  languages?: string[];
  bio?: string | null;
  empanelment_status?: EmpanelmentStatus;
  max_active_cases?: number;
  is_active?: boolean;
}

export interface ArbitratorItem {
  user_id: string;
  profile_id: string | null;
  email: string | null;
  full_name: string;
  phone: string | null;
  staff_code: string | null;
  user_status: UserStatus;
  expertise_tags: string[];
  qualification: string | null;
  bar_council_no: string | null;
  years_experience: number | null;
  city: string | null;
  state: string | null;
  languages: string[];
  empanelment_status: EmpanelmentStatus;
  max_active_cases: number;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface ArbitratorDetailResponse extends ArbitratorItem {
  bio: string | null;
  must_change_password: boolean;
  updated_at: string;
}

export interface ArbitratorCreateResponse extends ArbitratorDetailResponse {
  email_queued: boolean;
  debug_temporary_password?: string;
  message: string;
}

export interface ArbitratorListResponse {
  items: ArbitratorItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface ArbitratorListParams {
  search?: string;
  expertise_tag?: string;
  empanelment_status?: EmpanelmentStatus;
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

// ---------------------------------------------------------------------------
// Respondents (Read-Only Borrower Directory)
// ---------------------------------------------------------------------------

export interface RespondentDirectoryItem {
  user_id: string;
  loan_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  case_count: number;
  last_login_at: string | null;
  created_at: string;
}

export interface RespondentListResponse {
  items: RespondentDirectoryItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface RespondentListParams {
  search?: string;
  status?: UserStatus;
  limit?: number;
  offset?: number;
}