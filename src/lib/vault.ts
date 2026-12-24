import type { DocumentVisibility } from "@/types/vault";

export interface DocTypePreset {
  value: string;
  label: string;
  defaultStage?: number;
}

export const VAULT_DOC_TYPE_PRESETS: DocTypePreset[] = [
  { value: "LOAN_AGREEMENT", label: "Loan Agreement", defaultStage: 1 },
  { value: "SEC_21_NOTICE", label: "Section 21 Notice", defaultStage: 2 },
  { value: "COMMENCEMENT_MEMO", label: "Commencement Memo", defaultStage: 3 },
  { value: "SEC_12_DECL", label: "Section 12(1) Declaration", defaultStage: 4 },
  { value: "PO1", label: "Procedural Order No. 1", defaultStage: 5 },
  { value: "SOC", label: "Statement of Claim", defaultStage: 6 },
  { value: "SOD", label: "Statement of Defence", defaultStage: 7 },
  { value: "VAKALATNAMA", label: "Vakalatnama", defaultStage: 7 },
  { value: "INTERIM_ORDER", label: "Interim Order", defaultStage: 10 },
  { value: "FINAL_AWARD", label: "Final Award (Sec 31)", defaultStage: 11 },
  { value: "EVIDENCE", label: "Evidence / Exhibit" },
  { value: "ADDENDUM", label: "Addendum" },
  { value: "OTHER", label: "Other Document" },
];

export const DOC_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  VAULT_DOC_TYPE_PRESETS.map((item) => [item.value, item.label])
);

export function formatDocType(docType: string): string {
  if (DOC_TYPE_LABELS[docType]) return DOC_TYPE_LABELS[docType];
  return docType
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatLockReason(reason: string | null | undefined): string {
  if (!reason) return "Read-only Vault";
  if (reason === "STAGE_11_FINAL_AWARD") return "Final Award issued (Stage 11)";
  if (reason === "CASE_ARCHIVED") return "Case archived";
  if (reason === "ADMIN_HOLD") return "Administrative hold";
  return reason
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const VISIBILITY_META: Record<
  DocumentVisibility,
  { label: string; shortLabel: string; description: string }
> = {
  SHARED_WITH_PARTIES: {
    label: "Shared with parties",
    shortLabel: "Shared",
    description: "Visible to Claimant, Borrower, Arbitrator, and Case Team.",
  },
  INTERNAL_ONLY: {
    label: "Internal staff only",
    shortLabel: "Internal",
    description: "Visible only to IIDRC Admins and Case Managers.",
  },
};

export async function computeBrowserSha256(file: File): Promise<string | null> {
  try {
    if (typeof window === "undefined" || !window.crypto?.subtle?.digest) {
      return null;
    }
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}