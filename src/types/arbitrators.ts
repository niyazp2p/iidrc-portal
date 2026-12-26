export type ArbitratorAssignmentStatus =
  | "INVITED"
  | "ACCEPTED"
  | "DECLINED"
  | "RECUSED"
  | "REMOVED";

export type ArbitratorDecision = "ACCEPTED" | "DECLINED";

export const MAX_DECLARATION_MB = 15;
export const MAX_DECLARATION_BYTES = MAX_DECLARATION_MB * 1024 * 1024;

export interface ArbitratorInviteRequest {
  arbitrator_user_id: string;
  expertise_matched?: string | null;
  reason?: string | null;
}

export interface ArbitratorRespondRequest {
  decision: ArbitratorDecision;
  reason?: string | null;
}

export interface NeutralityDeclarationResponse {
  id: string;
  assignment_id: string;
  case_id: string;
  declaration_doc_id: string | null;
  cloudinary_public_id: string;
  sha256_hash: string;
  disclosure_notes: string | null;
  disclosed_to_claimant_at: string | null;
  disclosed_to_respondent_at: string | null;
  signed_at: string;
}

export interface ArbitratorAssignmentResponse {
  id: string;
  case_id: string;
  arbitrator_user_id: string;
  expertise_matched: string | null;
  status: ArbitratorAssignmentStatus;
  vault_unlocked: boolean;
  reason: string | null;
  responded_at: string | null;
  declaration: NeutralityDeclarationResponse | null;
}

export interface ArbitratorWorkloadItem {
  user_id: string;
  profile_id: string | null;
  email: string | null;
  full_name: string;
  phone: string | null;
  staff_code: string | null;
  user_status: string;
  expertise_tags: string[];
  qualification: string | null;
  bar_council_no: string | null;
  years_experience: number | null;
  city: string | null;
  state: string | null;
  empanelment_status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING";
  is_active: boolean;
  max_active_cases: number;
  active_load: number;
  utilization_pct: number;
  invited_count: number;
  accepted_count: number;
  declined_count: number;
  recused_count: number;
  removed_count: number;
  pending_declarations_count: number;
  last_activity_at: string | null;
}

export interface ArbitratorWorkloadSummary {
  total_empanelled: number;
  active_on_panel: number;
  pending_declarations: number;
  avg_utilization_pct: number;
}

export interface ArbitratorWorkloadResponse {
  items: ArbitratorWorkloadItem[];
  total: number;
  limit: number;
  offset: number;
  summary: ArbitratorWorkloadSummary;
}

export interface ArbitratorWorkloadParams {
  search?: string;
  expertise_tag?: string;
  empanelment_status?: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING";
  overloaded_only?: boolean;
  limit?: number;
  offset?: number;
}

export interface ArbitratorCaseAssignmentSummary {
  assignment_id: string;
  case_id: string;
  case_no: string | null;
  title: string;
  status: ArbitratorAssignmentStatus;
  expertise_matched: string | null;
  vault_unlocked: boolean;
  responded_at: string | null;
  declaration_signed_at: string | null;
}