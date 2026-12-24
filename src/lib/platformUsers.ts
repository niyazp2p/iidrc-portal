import type { BadgeVariant } from "@/components/ui";
import type { ClientOrgType, EmpanelmentStatus } from "@/types/platformUsers";

export const ORG_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_\-]{1,31}$/;
export const GSTIN_PATTERN = /^[0-9A-Z]{15}$/;
export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const CLIENT_ORG_TYPE_LABELS: Record<ClientOrgType, string> = {
  NBFC: "NBFC",
  BANK: "Bank",
  MSME: "MSME",
  FINTECH: "Fintech",
  CORPORATE: "Corporate",
  OTHER: "Other",
};

export const CLIENT_ORG_TYPE_VARIANTS: Record<ClientOrgType, BadgeVariant> = {
  NBFC: "gold",
  BANK: "dark",
  MSME: "info",
  FINTECH: "success",
  CORPORATE: "neutral",
  OTHER: "neutral",
};

export const CLIENT_ORG_TYPE_OPTIONS: Array<{
  value: ClientOrgType;
  label: string;
}> = [
  { value: "NBFC", label: "NBFC" },
  { value: "BANK", label: "Bank" },
  { value: "MSME", label: "MSME" },
  { value: "FINTECH", label: "Fintech" },
  { value: "CORPORATE", label: "Corporate" },
  { value: "OTHER", label: "Other" },
];

export const EMPANELMENT_STATUS_META: Record<
  EmpanelmentStatus,
  { label: string; variant: BadgeVariant }
> = {
  ACTIVE: { label: "Empanelled", variant: "success" },
  PENDING: { label: "Pending", variant: "info" },
  SUSPENDED: { label: "Suspended", variant: "danger" },
  INACTIVE: { label: "Inactive", variant: "neutral" },
};

export const EMPANELMENT_STATUS_OPTIONS: Array<{
  value: EmpanelmentStatus;
  label: string;
}> = [
  { value: "ACTIVE", label: "Active (Empanelled)" },
  { value: "PENDING", label: "Pending" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "INACTIVE", label: "Inactive" },
];

/** Exact-case tags so backend JSONB `.contains([expertise_tag])` filtering stays reliable. */
export const ARBITRATOR_EXPERTISE_PRESETS = [
  "NBFC Loans",
  "Vehicle Finance",
  "MSME Credit",
  "Personal Loans",
  "Consumer Durables",
  "Commercial Contracts",
  "Supply Chain Finance",
  "Banking & Recovery",
] as const;

export const ARBITRATOR_LANGUAGE_PRESETS = [
  "English",
  "Hindi",
  "Marathi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Bengali",
  "Gujarati",
] as const;

export function normalizeOrgCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "_");
}

export function sameStringList(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, idx) => item === b[idx]);
}