import type { BadgeVariant } from "@/components/ui";
import { MAX_UPLOAD_SIZE_MB } from "@/lib/constants";
import type {
  BulkCourierServiceMode,
  BulkNoticeBatchStatus,
  BulkNoticeChannel,
  BulkNoticeDispatchStatus,
  BulkNoticeMatchStatus,
  BulkNoticeSplitMode,
} from "@/types/bulknotices";

export const BULK_NOTICE_MAX_UPLOAD_MB = MAX_UPLOAD_SIZE_MB;
export const BULK_NOTICE_MAX_UPLOAD_BYTES =
  BULK_NOTICE_MAX_UPLOAD_MB * 1024 * 1024;
export const BULK_NOTICE_LARGE_FILE_WARN_MB = 25;
export const BULK_NOTICE_POLL_INTERVAL_MS = 2500;

export const BATCH_STATUS_META: Record<
  BulkNoticeBatchStatus,
  { label: string; variant: BadgeVariant }
> = {
  UPLOADED: { label: "Uploaded", variant: "neutral" },
  SPLITTING: { label: "Splitting & verifying", variant: "info" },
  READY_TO_DISPATCH: { label: "Ready to dispatch", variant: "gold" },
  HAS_ISSUES: { label: "Needs review", variant: "warning" },
  DISPATCHING: { label: "Dispatching", variant: "gold" },
  COMPLETED: { label: "Completed", variant: "success" },
  PARTIAL: { label: "Partial", variant: "warning" },
  FAILED: { label: "Failed", variant: "danger" },
};

export const MATCH_STATUS_META: Record<
  BulkNoticeMatchStatus,
  { label: string; variant: BadgeVariant; hint: string }
> = {
  READY: {
    label: "Ready",
    variant: "success",
    hint: "Matched live case and cleared all integrity checks.",
  },
  CASE_NOT_CREATED: {
    label: "Case not created",
    variant: "warning",
    hint: "Still staged in a bulk import batch; confirm the import before sending.",
  },
  UNMATCHED_ORPHAN: {
    label: "Unmatched",
    variant: "danger",
    hint: "No matching Loan ID or Case No found in the selected org/folder scope.",
  },
  NAME_MISMATCH: {
    label: "Name mismatch",
    variant: "danger",
    hint: "Loan ID matched, but borrower name tokens were not found in this slice.",
  },
  PAGE_BLEED: {
    label: "Page bleed",
    variant: "danger",
    hint: "Multiple case IDs detected inside one slice; skip and re-upload fixed PDF.",
  },
  DUPLICATE_IN_PDF: {
    label: "Duplicate in PDF",
    variant: "danger",
    hint: "Same case/loan appears in more than one slice; skip and re-upload fixed PDF.",
  },
  WRONG_STAGE: {
    label: "Wrong stage",
    variant: "warning",
    hint: "Target case stage does not align with the selected batch stage.",
  },
  CASE_PAUSED_OR_CLOSED: {
    label: "Paused / closed",
    variant: "warning",
    hint: "Only REGISTERED cases are eligible for automated bulk dispatch.",
  },
  VAULT_LOCKED: {
    label: "Vault locked",
    variant: "dark",
    hint: "Case Vault is permanently sealed in read-only mode.",
  },
  ALREADY_SENT: {
    label: "Already sent",
    variant: "info",
    hint: "This case already has a matching stage document or notice dispatched.",
  },
  NO_CONTACTS: {
    label: "No contacts",
    variant: "warning",
    hint: "No valid email or phone matched the selected digital channels.",
  },
  NEEDS_MANUAL_REVIEW: {
    label: "Manual review",
    variant: "warning",
    hint: "Scanned or low-text slice; preview PDF and bind to a case manually.",
  },
  SKIPPED: {
    label: "Skipped",
    variant: "neutral",
    hint: "Excluded from dispatch by staff.",
  },
};

export const DISPATCH_STATUS_META: Record<
  BulkNoticeDispatchStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: "Pending", variant: "neutral" },
  DISPATCHED: { label: "Dispatched", variant: "success" },
  FAILED: { label: "Failed", variant: "danger" },
  SKIPPED: { label: "Skipped", variant: "neutral" },
};

export const SPLIT_MODE_META: Record<
  BulkNoticeSplitMode,
  { label: string; description: string }
> = {
  FIXED_ANCHOR_VERIFIED: {
    label: "Fixed pages + anchor check",
    description:
      "Slices every N pages (e.g., 4) and verifies every slice has one unique Loan ID with zero bleed.",
  },
  DYNAMIC_ANCHOR: {
    label: "Dynamic anchor split",
    description:
      "For variable-length notices; starts a new slice whenever a new Loan ID or Case No appears.",
  },
};

export const CHANNEL_META: Record<
  BulkNoticeChannel,
  { label: string; description: string }
> = {
  EMAIL: {
    label: "Email",
    description: "Attaches the PDF directly (signed link fallback above 15 MB).",
  },
  SMS: {
    label: "SMS",
    description: "Sends a notice alert to valid 10–15 digit phone numbers.",
  },
  WHATSAPP: {
    label: "WhatsApp",
    description: "Sends a notice message to valid 10–15 digit phone numbers.",
  },
  COURIER: {
    label: "Physical Courier",
    description: "Assigns the bound Vault PDF to an active onboarded vendor.",
  },
};

export const COURIER_SERVICE_MODE_OPTIONS: Array<{
  value: BulkCourierServiceMode;
  label: string;
}> = [
  { value: "PRIVATE", label: "Private Courier" },
  { value: "SPEED_POST", label: "India Post Speed Post" },
  { value: "RPAD", label: "Registered Post (RPAD)" },
];

export const TEMPLATE_PLACEHOLDERS: Array<{
  token: string;
  label: string;
  example: string;
}> = [
  { token: "{loan_id}", label: "Loan ID", example: "LN-2026-00412" },
  { token: "{case_no}", label: "Case No", example: "IIDRC-2026-0084" },
  { token: "{borrower_name}", label: "Borrower", example: "Rajesh Kumar" },
  { token: "{stage_no}", label: "Stage", example: "02" },
];

/** Statuses that the backend rejects with 409 on manual case binding. */
export const HARD_NON_OVERRIDABLE_STATUSES: ReadonlySet<BulkNoticeMatchStatus> =
  new Set(["PAGE_BLEED", "DUPLICATE_IN_PDF"]);

const IN_FLIGHT_BATCH_STATUSES: ReadonlySet<BulkNoticeBatchStatus> = new Set([
  "UPLOADED",
  "SPLITTING",
  "DISPATCHING",
]);

const LOCKED_BATCH_STATUSES: ReadonlySet<BulkNoticeBatchStatus> = new Set([
  "DISPATCHING",
  "COMPLETED",
  "PARTIAL",
]);

export function isBulkBatchInFlight(
  status?: BulkNoticeBatchStatus | null
): boolean {
  return Boolean(status && IN_FLIGHT_BATCH_STATUSES.has(status));
}

export function isBulkBatchLocked(
  status?: BulkNoticeBatchStatus | null
): boolean {
  return Boolean(status && LOCKED_BATCH_STATUSES.has(status));
}

export function canManuallyBindSlice(
  matchStatus: BulkNoticeMatchStatus,
  batchStatus: BulkNoticeBatchStatus
): boolean {
  if (isBulkBatchLocked(batchStatus)) return false;
  return !HARD_NON_OVERRIDABLE_STATUSES.has(matchStatus);
}

const STATIC_WARNING_LABELS: Record<string, string> = {
  SCANNED_OR_LOW_TEXT: "Scanned / low extractable text",
  MULTIPLE_IDS_ON_PAGE_1: "Multiple IDs found on page 1",
  PAGE_BLEED_MULTI_CASE: "Multiple cases detected in slice",
  PAGE_BLEED_CROSS_REF: "Cross-reference ID mismatch",
  MATCHED_VIA_BODY_SCAN: "Matched from body text (not page 1 header)",
  NAME_NOT_FOUND_IN_SLICE: "Borrower name not found in slice",
  MISSING_DIGITAL_CONTACTS: "No valid email or phone on borrower",
  MANUAL_OVERRIDE: "Manually verified & bound",
};

export function formatBulkNoticeWarning(code: string): string {
  if (STATIC_WARNING_LABELS[code]) return STATIC_WARNING_LABELS[code];

  if (code.startsWith("PARTIAL_NAME_MATCH:MISSING_")) {
    const missing = code
      .slice("PARTIAL_NAME_MATCH:MISSING_".length)
      .replaceAll("_", ", ");
    return `Partial name match (missing: ${missing})`;
  }
  if (code.startsWith("STAGE_MISMATCH:CASE_AT_STAGE_")) {
    const st = code.slice("STAGE_MISMATCH:CASE_AT_STAGE_".length);
    return `Case is currently at Stage ${st}`;
  }
  if (code.startsWith("DUPLICATE_WITH_SLICE_")) {
    const slices = code
      .slice("DUPLICATE_WITH_SLICE_".length)
      .replaceAll("_", ", #");
    return `Duplicate of slice #${slices}`;
  }
  if (code.startsWith("PRE_SKIP_STATUS:")) {
    return `Prior status before skip: ${code.slice("PRE_SKIP_STATUS:".length)}`;
  }

  return code
    .toLowerCase()
    .split("_")
    .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : p))
    .join(" ");
}

export function formatSliceBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatShortSha256(hash: string | null | undefined): string {
  if (!hash) return "—";
  if (hash.length <= 14) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function extractFilenameFromDisposition(
  header: string | null | undefined,
  fallback: string
): string {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = header.match(/filename="?([^";\n]+)"?/i);
  return plainMatch?.[1]?.trim() || fallback;
}