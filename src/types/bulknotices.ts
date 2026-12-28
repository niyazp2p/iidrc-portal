export type BulkNoticeSplitMode = "FIXED_ANCHOR_VERIFIED" | "DYNAMIC_ANCHOR";

export type BulkNoticeBatchStatus =
  | "UPLOADED"
  | "SPLITTING"
  | "READY_TO_DISPATCH"
  | "HAS_ISSUES"
  | "DISPATCHING"
  | "COMPLETED"
  | "PARTIAL"
  | "FAILED";

export type BulkNoticeMatchStatus =
  | "READY"
  | "CASE_NOT_CREATED"
  | "UNMATCHED_ORPHAN"
  | "NAME_MISMATCH"
  | "PAGE_BLEED"
  | "DUPLICATE_IN_PDF"
  | "WRONG_STAGE"
  | "CASE_PAUSED_OR_CLOSED"
  | "VAULT_LOCKED"
  | "ALREADY_SENT"
  | "NO_CONTACTS"
  | "NEEDS_MANUAL_REVIEW"
  | "SKIPPED";

export type BulkNoticeDispatchStatus =
  | "PENDING"
  | "DISPATCHED"
  | "FAILED"
  | "SKIPPED";

export type BulkNoticeChannel = "EMAIL" | "SMS" | "WHATSAPP" | "COURIER";

export type BulkCourierProviderType = "MANUAL_VENDOR" | "SHIPROCKET";

export type BulkCourierServiceMode = "PRIVATE" | "SPEED_POST" | "RPAD";

export interface BulkCourierDispatchConfig {
  provider_type: BulkCourierProviderType;
  vendor_id?: string | null;
  service_mode: BulkCourierServiceMode;
}

export interface StageCatalogItem {
  stage_no: number;
  doc_type: string;
  default_template_code: string;
  label: string;
}

export interface BulkNoticeJobSummary {
  id: string;
  job_type: string;
  status: string;
  progress_pct: number;
  total_count: number;
  processed_count: number;
  success_count: number;
  failed_count: number;
  error_summary: string | null;
}

export interface BulkNoticeCourierConfigSnapshot {
  provider_type?: BulkCourierProviderType | string;
  vendor_id?: string | null;
  service_mode?: BulkCourierServiceMode | string;
}

export interface BulkNoticeBatchResponse {
  id: string;
  batch_code: string;
  claimant_org_id: string | null;
  folder_id: string | null;
  stage_no: number;
  stage_label: string;
  doc_type: string;
  master_file_name: string;
  master_sha256: string;
  total_pages: number;
  master_purged_at: string | null;
  split_mode: BulkNoticeSplitMode;
  pages_per_doc: number | null;
  id_regex: string | null;
  template_code: string | null;
  subject_header: string | null;
  body_preview: string | null;
  channels: string[];
  courier_config: BulkNoticeCourierConfigSnapshot | null;
  status: BulkNoticeBatchStatus;
  total_slices: number;
  ready_count: number;
  issue_count: number;
  not_created_count: number;
  skipped_count: number;
  dispatched_count: number;
  failed_count: number;
  error_message: string | null;
  job_id: string | null;
  job: BulkNoticeJobSummary | null;
  created_by_id: string | null;
  confirmed_by_id: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BulkNoticeBatchListResponse {
  items: BulkNoticeBatchResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface BulkNoticeBatchListParams {
  status?: BulkNoticeBatchStatus;
  stage_no?: number;
  folder_id?: string;
  claimant_org_id?: string;
  limit?: number;
  offset?: number;
}

export interface BulkNoticeUploadParams {
  file: File;
  stage_no: number;
  doc_type?: string | null;
  claimant_org_id?: string | null;
  folder_id?: string | null;
  split_mode: BulkNoticeSplitMode;
  pages_per_doc?: number | null;
  id_regex?: string | null;
  onUploadProgress?: (pct: number) => void;
}

export interface BulkNoticeItemResponse {
  id: string;
  batch_id: string;
  slice_index: number;
  page_start: number;
  page_end: number;
  extracted_loan_id: string | null;
  extracted_case_no: string | null;
  extracted_text_snippet: string | null;
  matched_case_id: string | null;
  case_created: boolean;
  matched_case_no: string | null;
  matched_case_loan_id: string | null;
  matched_case_status: string | null;
  matched_case_stage: number | null;
  staged_import_row_id: string | null;
  staged_import_batch_code: string | null;
  staged_import_row_number: number | null;
  borrower_name: string | null;
  borrower_emails: string[];
  borrower_phones: string[];
  slice_sha256: string;
  slice_bytes: number;
  vault_document_id: string | null;
  notice_id: string | null;
  dispatch_status: BulkNoticeDispatchStatus;
  match_status: BulkNoticeMatchStatus;
  warnings: string[];
  error_message: string | null;
  is_skipped: boolean;
  manual_override_reason: string | null;
  overridden_by_id: string | null;
  overridden_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BulkNoticeItemListResponse {
  items: BulkNoticeItemResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface BulkNoticeItemListParams {
  match_status?: BulkNoticeMatchStatus;
  dispatch_status?: BulkNoticeDispatchStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface BulkNoticePreviewResponse {
  item_id: string;
  batch_id: string;
  slice_index: number;
  page_start: number;
  page_end: number;
  sha256_hash: string;
  signed_url: string;
  expires_in_seconds: number;
}

export interface BulkNoticeItemPatchRequest {
  is_skipped?: boolean | null;
  matched_case_id?: string | null;
  manual_override_reason?: string | null;
}

export interface BulkNoticeItemPatchResponse {
  item_id: string;
  batch_id: string;
  slice_index: number;
  match_status: BulkNoticeMatchStatus;
  matched_case_id: string | null;
  is_skipped: boolean;
  dispatch_status: BulkNoticeDispatchStatus;
  warnings: string[];
  batch_status: BulkNoticeBatchStatus;
  ready_count: number;
  issue_count: number;
  skipped_count: number;
}

export interface BulkNoticeConfirmRequest {
  channels: BulkNoticeChannel[];
  template_code?: string | null;
  subject_header: string;
  body_preview: string;
  allow_partial?: boolean;
  courier?: BulkCourierDispatchConfig | null;
}

export interface BulkNoticeConfirmResponse {
  batch_id: string;
  batch_code: string;
  status: BulkNoticeBatchStatus;
  queued_slices: number;
  job_id: string;
  celery_task_id: string;
}