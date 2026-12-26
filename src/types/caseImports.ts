export type CaseImportFileFormat = "XLSX" | "CSV";

export type CaseImportSourceType = "ORG_REQUEST" | "ADMIN_DIRECT";

export type BatchZipStatus = "NONE" | "QUEUED" | "MATCHING" | "MATCHED" | "FAILED";

export type BulkFolderStatus = "OPEN" | "ACTIVE" | "CLOSED" | "ARCHIVED";

export type CaseImportBatchStatus =
  | "SUBMITTED"
  | "PARSING"
  | "VALIDATED"
  | "HAS_ERRORS"
  | "UNDER_REVIEW"
  | "READY_FOR_REVIEW"
  | "CHANGES_REQUESTED"
  | "REJECTED"
  | "CONFIRMING"
  | "COMPLETED"
  | "PARTIAL"
  | "FAILED"
  | "ARCHIVED";

export type CaseImportRowStatus =
  | "PENDING"
  | "VALID"
  | "INVALID"
  | "IMPORTED"
  | "SKIPPED";

export type RowPdfMatchStatus =
  | "PENDING"
  | "MATCHED"
  | "MISSING_PDF"
  | "MULTIPLE_PDFS"
  | "CONTENT_MISMATCH";

export type BulkZipArtifactStatus =
  | "MATCHED"
  | "UNMATCHED"
  | "REJECTED"
  | "UPLOADED"
  | "FAILED";

export type BulkZipDocType = "LOAN_AGREEMENT" | "SOA" | "KYC" | "OTHER";

export type NoticeChannel = "EMAIL" | "SMS" | "WHATSAPP";

export interface ImportErrorDetail {
  field: string;
  message: string;
}

export interface ImportBatchCreateResponse {
  id: string;
  batch_code: string;
  client_org_id: string | null;
  folder_id?: string | null;
  source_type?: CaseImportSourceType;
  file_name: string;
  file_format: CaseImportFileFormat;
  zip_file_name?: string | null;
  zip_status?: BatchZipStatus;
  status: CaseImportBatchStatus;
  job_id: string | null;
  celery_task_id: string | null;
  created_at: string;
  message: string;
}

export interface OrgBulkRequestResubmitResponse {
  batch_id: string;
  batch_code: string;
  status: CaseImportBatchStatus;
  zip_status: BatchZipStatus;
  replaced_excel: boolean;
  replaced_zip: boolean;
  job_id: string | null;
  celery_task_id: string | null;
  message: string;
}

export interface BatchAssignManagerRequest {
  case_manager_id: string;
  reason: string;
}

export interface ImportBatchSummary {
  id: string;
  batch_code: string;
  client_org_id: string | null;
  client_org_name?: string | null;
  client_org_code?: string | null;
  folder_id?: string | null;
  folder_code?: string | null;
  folder_name?: string | null;
  uploaded_by_id: string;
  uploaded_by_name?: string | null;
  assigned_case_manager_id?: string | null;
  assigned_case_manager_name?: string | null;
  assigned_by_id?: string | null;
  assigned_at?: string | null;
  source_type?: CaseImportSourceType;
  file_name: string;
  file_format: CaseImportFileFormat;
  zip_file_name?: string | null;
  zip_status?: BatchZipStatus;
  missing_pdf_count?: number;
  orphan_pdf_count?: number;
  status: CaseImportBatchStatus;
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  created_cases_count: number;
  error_summary: string | null;
  submitted_at?: string | null;
  reviewed_by_id?: string | null;
  reviewed_at?: string | null;
  rejection_reason?: string | null;
  archived_at: string | null;
  archived_by_id: string | null;
  restore_reason: string | null;
  job_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImportBatchListResponse {
  items: ImportBatchSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface ImportBatchListParams {
  source_type?: CaseImportSourceType;
  status?: CaseImportBatchStatus;
  client_org_id?: string;
  folder_id?: string;
  unassigned_only?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}

export type CaseImportBatchListParams = ImportBatchListParams;

export interface ImportRowResponse {
  id: string;
  batch_id: string;
  row_number: number;
  raw_data: Record<string, unknown>;
  normalized_data: Record<string, unknown> | null;
  validation_status: CaseImportRowStatus;
  errors: ImportErrorDetail[];
  pdf_match_status?: RowPdfMatchStatus;
  matched_artifact_count?: number;
  verification_warnings?: ImportErrorDetail[];
  corrected_by_id: string | null;
  corrected_at: string | null;
  created_case_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImportRowListResponse {
  batch_id: string;
  items: ImportRowResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface ImportRowPatchRequest {
  updates: Record<string, unknown>;
  mark_skipped?: boolean;
}

export interface RevalidateResponse {
  batch_id: string;
  status: CaseImportBatchStatus;
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  missing_pdf_count?: number;
  orphan_pdf_count?: number;
  job_id?: string | null;
  celery_task_id?: string | null;
  message: string;
}

export interface ConfirmBatchRequest {
  folder_id?: string | null;
  folder_name?: string | null;
  case_manager_id?: string | null;
  arbitrator_id?: string | null;
  register_immediately?: boolean;
  allow_partial?: boolean;
  allow_missing_pdfs?: boolean;
  default_seat_of_arbitration?: string;
  default_language?: string;
  reason?: string | null;
}

export interface ConfirmBatchResponse {
  batch_id: string;
  batch_code: string;
  folder_id?: string | null;
  folder_code?: string | null;
  status: CaseImportBatchStatus;
  job_id: string | null;
  celery_task_id: string | null;
  message: string;
}

export interface BatchArchiveRequest {
  reason: string;
}

export interface BatchActionResponse {
  batch_id: string;
  batch_code: string;
  status: CaseImportBatchStatus;
  message: string;
}

export interface ZipUploadQueuedResponse {
  batch_id: string;
  batch_code: string;
  mode?: "pre_confirm" | "post_confirm";
  bytes_uploaded: number;
  job_id: string;
  celery_task_id: string;
  status: string;
  message: string;
}

export interface ZipArtifactItem {
  id: string;
  entry_name: string;
  relative_folder?: string | null;
  original_filename?: string;
  doc_type?: BulkZipDocType;
  detected_doc_type?: BulkZipDocType;
  doc_type_label?: string | null;
  pdf_text_verified?: boolean;
  mime_type?: string;
  matched_loan_id: string | null;
  matched_row_id?: string | null;
  matched_case_id: string | null;
  vault_document_id?: string | null;
  sha256_hash: string | null;
  file_size_bytes?: number;
  bytes_size?: number;
  cloudinary_public_id: string | null;
  status: BulkZipArtifactStatus;
  error_message: string | null;
  created_at: string;
}

export interface ZipReportResponse {
  batch_id: string;
  batch_code: string;
  zip_status?: BatchZipStatus;
  counts: Record<string, number>;
  items: ZipArtifactItem[];
}

export interface ArtifactPreviewResponse {
  artifact_id: string;
  original_filename: string;
  doc_type_label?: string | null;
  mime_type: string;
  sha256_hash: string | null;
  preview_url: string;
}

export interface VerificationDiscrepancyRow {
  row_id: string;
  row_number: number;
  loan_id: string | null;
  respondent_name: string | null;
  validation_status: CaseImportRowStatus;
  pdf_match_status: RowPdfMatchStatus;
  errors: ImportErrorDetail[];
  warnings: ImportErrorDetail[];
}

export interface BatchVerificationReportResponse {
  batch_id: string;
  batch_code: string;
  status: CaseImportBatchStatus;
  zip_status: BatchZipStatus;
  requeued_zip_job: boolean;
  job_id: string | null;
  celery_task_id: string | null;
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  matched_pdf_rows: number;
  missing_pdf_count: number;
  multiple_pdf_rows: number;
  content_mismatch_rows: number;
  orphan_pdf_count: number;
  missing_headers?: string[];
  invalid_row_items: VerificationDiscrepancyRow[];
  missing_pdf_items: VerificationDiscrepancyRow[];
  content_mismatch_items: VerificationDiscrepancyRow[];
  orphan_pdfs: ZipArtifactItem[];
  message: string;
}

export interface ImportMessageCreateRequest {
  body: string;
  is_internal?: boolean;
  attachment_url?: string | null;
}

export interface ImportMessageResponse {
  id: string;
  batch_id: string;
  sender_id: string;
  sender_name: string | null;
  sender_staff_code: string | null;
  sender_role_snapshot: string | null;
  body: string;
  is_internal: boolean;
  attachment_url: string | null;
  created_at: string;
  created_at_ist: string;
}

export interface ImportMessageListResponse {
  batch_id: string;
  items: ImportMessageResponse[];
  total: number;
}

export interface FolderAssigneeBrief {
  user_id: string;
  full_name: string;
  staff_code: string | null;
  email: string | null;
}

export interface BulkCaseFolderCreateRequest {
  client_org_id: string;
  name: string;
  assigned_case_manager_id?: string | null;
  assigned_arbitrator_id?: string | null;
  notes?: string | null;
}

export interface BulkCaseFolderSummary {
  id: string;
  folder_code: string;
  name: string;
  client_org_id: string;
  client_org_name: string | null;
  client_org_code: string | null;
  created_by_id: string;
  assigned_case_manager: FolderAssigneeBrief | null;
  assigned_arbitrator: FolderAssigneeBrief | null;
  status: BulkFolderStatus;
  notes: string | null;
  batch_count: number;
  case_count: number;
  created_at: string;
  updated_at: string;
}

export interface BulkCaseFolderDetailResponse extends BulkCaseFolderSummary {
  batches: ImportBatchSummary[];
}

export interface BulkCaseFolderListResponse {
  items: BulkCaseFolderSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface BulkCaseFolderAssignRequest {
  assigned_case_manager_id?: string | null;
  assigned_arbitrator_id?: string | null;
  cascade_to_existing_cases?: boolean;
  reason: string;
}

export interface BulkCaseFolderAssignResponse {
  folder: BulkCaseFolderSummary;
  cm_assigned_count: number;
  cm_skipped_count: number;
  arbitrator_invited_count: number;
  arbitrator_skipped_count: number;
  cascade_errors: string[];
  message: string;
}

export interface BulkAssignManagerRequest {
  case_ids: string[];
  manager_id: string;
  assignment_role?: "PRIMARY" | "CO_MANAGER";
  reason: string;
}

export interface BulkAssignArbitratorRequest {
  case_ids: string[];
  arbitrator_user_id: string;
  expertise_matched?: string | null;
  reason: string;
}

export interface BulkStageAdvanceRequest {
  case_ids: string[];
  reason: string;
}

export interface BulkNoticesRequest {
  case_ids: string[];
  notice_type: string;
  template_code?: string | null;
  channels?: NoticeChannel[];
  reason: string;
}

export interface BulkActionResultResponse {
  requested_count?: number;
  succeeded_count?: number;
  updated_count?: number;
  invited_count?: number;
  advanced_count?: number;
  queued_count?: number;
  skipped_count: number;
  errors?: Array<Record<string, string>>;
  celery_task_id?: string | null;
  message?: string;
}

export interface CaseCsvExportParams {
  case_ids?: string[];
  status?: string;
  bulk_folder_id?: string;
  import_batch_id?: string;
  claimant_org_id?: string;
}