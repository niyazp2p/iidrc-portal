import type { BadgeVariant } from "@/components/ui";
import type {
  BulkZipArtifactStatus,
  CaseImportBatchStatus,
  CaseImportRowStatus,
  RowPdfMatchStatus,
} from "@/types/caseImports";

export const MAX_IMPORT_SHEET_MB = 25;
export const MAX_ZIP_UPLOAD_MB = 200;
export const MAX_ZIP_UPLOAD_BYTES = MAX_ZIP_UPLOAD_MB * 1024 * 1024;

export const BATCH_STATUS_META: Record<
  CaseImportBatchStatus,
  { label: string; variant: BadgeVariant }
> = {
  SUBMITTED: { label: "Submitted", variant: "info" },
  PARSING: { label: "Parsing", variant: "info" },
  VALIDATED: { label: "Ready", variant: "gold" },
  HAS_ERRORS: { label: "Needs fixes", variant: "warning" },
  UNDER_REVIEW: { label: "In review", variant: "info" },
  READY_FOR_REVIEW: { label: "Ready for review", variant: "gold" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "warning" },
  REJECTED: { label: "Rejected", variant: "danger" },
  CONFIRMING: { label: "Creating cases", variant: "gold" },
  COMPLETED: { label: "Completed", variant: "success" },
  PARTIAL: { label: "Partial", variant: "warning" },
  FAILED: { label: "Failed", variant: "danger" },
  ARCHIVED: { label: "Archived", variant: "neutral" },
};

export const ROW_STATUS_META: Record<
  CaseImportRowStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: "Pending", variant: "neutral" },
  VALID: { label: "Valid", variant: "success" },
  INVALID: { label: "Invalid", variant: "danger" },
  IMPORTED: { label: "Imported", variant: "dark" },
  SKIPPED: { label: "Skipped", variant: "warning" },
};

export const PDF_MATCH_STATUS_META: Record<
  RowPdfMatchStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: "Pending", variant: "neutral" },
  MATCHED: { label: "Matched", variant: "success" },
  MISSING_PDF: { label: "Missing PDF", variant: "warning" },
  MULTIPLE_PDFS: { label: "Multiple PDFs", variant: "info" },
  CONTENT_MISMATCH: { label: "Check text", variant: "warning" },
};

export const ZIP_ARTIFACT_STATUS_META: Record<
  BulkZipArtifactStatus,
  { label: string; variant: BadgeVariant }
> = {
  MATCHED: { label: "Matched", variant: "info" },
  UPLOADED: { label: "Uploaded", variant: "success" },
  UNMATCHED: { label: "Unmatched", variant: "warning" },
  REJECTED: { label: "Rejected", variant: "danger" },
  FAILED: { label: "Failed", variant: "danger" },
};

export function isBatchInFlight(status: CaseImportBatchStatus): boolean {
  return (
    status === "PARSING" ||
    status === "CONFIRMING" ||
    status === "SUBMITTED"
  );
}