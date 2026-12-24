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