import type { RoleScope, UserStatus } from "./rbac";

export interface CaseManagerAdminCreate {
  email: string;
  full_name: string;
  phone?: string | null;
  /** Omit completely when auto-generating a temporary password on the server. */
  password?: string;
  department?: string | null;
  designation?: string | null;
  specializations?: string[];
  max_active_cases?: number;
  is_available_for_assignment?: boolean;
  notes?: string | null;
}

export interface CaseManagerAdminUpdate {
  full_name?: string;
  phone?: string | null;
  department?: string | null;
  designation?: string | null;
  specializations?: string[];
  max_active_cases?: number;
  is_available_for_assignment?: boolean;
  notes?: string | null;
  status?: UserStatus;
  reason?: string | null;
}

export interface CaseManagerWorkloadResponse {
  user_id: string;
  staff_code: string | null;
  full_name: string;
  email: string | null;
  status: UserStatus;
  department: string | null;
  designation: string | null;
  is_available_for_assignment: boolean;
  primary_count: number;
  co_manager_count: number;
  paused_count: number;
  total_active: number;
  max_active_cases: number;
  utilization_pct: number;
}

export interface CaseManagerListItem extends CaseManagerWorkloadResponse {
  profile_id: string | null;
  phone: string | null;
  specializations: string[];
  last_login_at: string | null;
  created_at: string;
}

export interface CaseManagerListResponse {
  items: CaseManagerListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface CaseManagerListParams {
  search?: string;
  status?: UserStatus;
  is_available?: boolean;
  limit?: number;
  offset?: number;
}

export interface CaseManagerAssignmentBrief {
  assignment_id: string;
  case_id: string;
  case_no: string | null;
  title: string;
  case_status: string;
  current_stage: number;
  is_sla_paused: boolean;
  claim_amount: string | number | null;
  assignment_role: "PRIMARY" | "CO_MANAGER" | string;
  is_active: boolean;
  assigned_at: string;
  unassigned_at: string | null;
}

export interface CaseManagerDetailResponse extends CaseManagerListItem {
  notes: string | null;
  scope: RoleScope;
  must_change_password: boolean;
  recent_assignments: CaseManagerAssignmentBrief[];
}

export interface CaseManagerCreateResponse extends CaseManagerListItem {
  notes: string | null;
  scope: RoleScope;
  must_change_password: boolean;
  email_queued: boolean;
  debug_temporary_password?: string;
  message: string;
}

export interface CaseManagerUpdateResponse extends CaseManagerDetailResponse {
  sessions_revoked: boolean;
  active_cases_requiring_reassignment: number;
  message: string;
}

export interface TeamMonitoringResponse {
  managers: CaseManagerWorkloadResponse[];
  total_managers: number;
  available_managers: number;
  unassigned_registered_cases: number;
}

export interface CaseManagerCasesResponse {
  case_manager_id: string;
  items: CaseManagerAssignmentBrief[];
  total: number;
  limit: number;
  offset: number;
}

export interface CaseManagerCasesParams {
  active_only?: boolean;
  limit?: number;
  offset?: number;
}

export interface CaseManagerMeDashboardResponse {
  user_id: string;
  staff_code: string | null;
  full_name: string;
  department: string | null;
  designation: string | null;
  is_available_for_assignment: boolean;
  primary_count: number;
  co_manager_count: number;
  paused_count: number;
  total_active: number;
  max_active_cases: number;
  utilization_pct: number;
  newly_assigned_last_7_days: number;
}