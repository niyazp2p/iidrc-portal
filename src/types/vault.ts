export type DocumentVisibility = "INTERNAL_ONLY" | "SHARED_WITH_PARTIES";

export type ViewerPartySide =
  | "STAFF"
  | "ARBITRATOR"
  | "CLAIMANT"
  | "RESPONDENT";

export type VaultLockReason =
  | "STAGE_11_FINAL_AWARD"
  | "CASE_ARCHIVED"
  | "ADMIN_HOLD";

export const MAX_VAULT_UPLOAD_MB = 25;
export const MAX_VAULT_UPLOAD_BYTES = MAX_VAULT_UPLOAD_MB * 1024 * 1024;

export interface VaultDocumentResponse {
  id: string;
  case_id: string;
  stage_no: number;
  doc_type: string;
  visibility: DocumentVisibility;
  version_no: number;
  parent_doc_id: string | null;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  cloudinary_public_id: string;
  sha256_hash: string;
  uploaded_by_id: string | null;
  is_locked: boolean;
  created_at: string;
}

export interface VaultStageGroup {
  stage_no: number;
  documents: VaultDocumentResponse[];
}

export interface VaultOverviewResponse {
  case_id: string;
  is_locked: boolean;
  lock_reason: string | null;
  total_documents: number;
  stages: VaultStageGroup[];
}

export interface DocumentPreviewResponse {
  document_id: string;
  signed_url: string;
  sha256_hash: string;
  viewer_party_side: ViewerPartySide;
  viewed_at: string;
}

export interface DocumentVerifyResponse {
  document_id: string;
  valid: boolean;
  stored_sha256: string;
  computed_sha256: string;
  bytes_checked: number;
}

export interface BatchVaultVerifyResponse {
  case_id: string;
  job_id: string;
  celery_task_id: string;
  status: string;
}

export interface VaultDeleteResponse {
  deleted: boolean;
  document_id: string;
  message: string;
}