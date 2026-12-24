export type CaseStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "RETURNED"
  | "REJECTED"
  | "REGISTERED"
  | "PAUSED"
  | "WITHDRAWN"
  | "SETTLED"
  | "CLOSED";

export type CaseClosureType = "WITHDRAWN" | "SETTLED" | "FINAL_AWARD";

export type PartyRole =
  | "CLAIMANT"
  | "RESPONDENT"
  | "CO_BORROWER"
  | "GUARANTOR"
  | "CLAIMANT_COUNSEL"
  | "RESPONDENT_COUNSEL";

export type AssignmentRole = "PRIMARY" | "CO_MANAGER";

export interface CasePartyInput {
  party_role: PartyRole;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_primary: boolean;
}

export interface CasePartyResponse {
  id: string;
  user_id: string | null;
  party_role: PartyRole;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_primary: boolean;
  created_at: string;
}

export interface CaseDraftCreateRequest {
  title: string;
  dispute_category: string;
  loan_id?: string | null;
  claimant_org_id?: string | null;
  claim_amount?: number | string | null;
  interest_rate?: number | string | null;
  currency?: string;
  agreement_date?: string | null;
  default_date?: string | null;
  seat_of_arbitration?: string;
  language?: string;
  description?: string | null;
  parties: CasePartyInput[];
}

export interface CaseDirectRegisterRequest extends CaseDraftCreateRequest {
  claim_amount: number | string;
}

export interface CaseUpdateRequest {
  title?: string;
  dispute_category?: string;
  loan_id?: string | null;
  claimant_org_id?: string | null;
  claim_amount?: number | string | null;
  interest_rate?: number | string | null;
  agreement_date?: string | null;
  default_date?: string | null;
  seat_of_arbitration?: string;
  language?: string;
  description?: string | null;
  parties?: CasePartyInput[];
}

export interface CaseAssignmentResponse {
  id: string;
  case_id: string;
  case_manager_id: string;
  manager_full_name: string | null;
  manager_staff_code: string | null;
  assignment_role: AssignmentRole;
  is_active: boolean;
  assigned_by_id: string;
  assigned_at: string;
  reason: string;
  unassigned_at: string | null;
  unassign_reason: string | null;
}

export interface CaseStatusHistoryResponse {
  id: string;
  from_status: string | null;
  to_status: string;
  changed_by_id: string;
  actor_staff_code_snapshot: string | null;
  reason: string | null;
  created_at: string;
}

export interface CaseListItem {
  id: string;
  case_no: string | null;
  client_serial_no: string | null;
  loan_id: string | null;
  claimant_org_id: string | null;
  bulk_folder_id?: string | null;
  import_batch_id?: string | null;
  title: string;
  dispute_category: string;
  claim_amount: string | number | null;
  currency: string;
  status: CaseStatus;
  current_stage: number;
  is_archived: boolean;
  is_sla_paused: boolean;
  primary_manager_id: string | null;
  primary_manager_staff_code: string | null;
  submitted_at: string | null;
  registered_at: string | null;
  created_at: string;
}

export interface CaseListResponse {
  items: CaseListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface CaseDetailResponse {
  id: string;
  case_no: string | null;
  client_serial_no: string | null;
  loan_id: string | null;
  claimant_org_id: string | null;
  created_by_id: string;
  import_batch_id?: string | null;
  bulk_folder_id?: string | null;
  source_lead_id: string | null;
  title: string;
  dispute_category: string;
  claim_amount: string | number | null;
  interest_rate: string | number | null;
  currency: string;
  agreement_date: string | null;
  default_date: string | null;
  seat_of_arbitration: string;
  language: string;
  description: string | null;
  status: CaseStatus;
  current_stage: number;
  is_archived: boolean;
  is_sla_paused: boolean;
  paused_at: string | null;
  pause_reason: string | null;
  closure_type: CaseClosureType | null;
  closure_reason: string | null;
  closed_at: string | null;
  submitted_at: string | null;
  registered_at: string | null;
  reviewed_by_id: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  parties: CasePartyResponse[];
  active_assignments: CaseAssignmentResponse[];
  status_history: CaseStatusHistoryResponse[];
  respondent_account_warning: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaseListParams {
  search?: string;
  status?: CaseStatus;
  dispute_category?: string;
  claimant_org_id?: string;
  assigned_manager_id?: string;
  bulk_folder_id?: string;
  import_batch_id?: string;
  stage?: number;
  is_paused?: boolean;
  is_archived?: boolean;
  unassigned_only?: boolean;
  from_date?: string;
  to_date?: string;
  limit?: number;
  offset?: number;
}

export interface CaseAssignManagerRequest {
  case_manager_id: string;
  assignment_role: AssignmentRole;
  reason: string;
}

export interface CaseReassignManagerRequest {
  new_case_manager_id: string;
  reason: string;
}

export interface CaseMessageResponse {
  case_id: string;
  message: string;
}