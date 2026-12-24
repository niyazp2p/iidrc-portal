import type { BadgeVariant } from "@/components/ui";
import type {
  AssignmentRole,
  CaseDraftCreateRequest,
  CasePartyInput,
  CasePartyResponse,
  CaseStatus,
  CaseUpdateRequest,
  PartyRole,
} from "@/types/cases";




export const CASE_STATUS_META: Record<
  CaseStatus,
  { label: string; variant: BadgeVariant; description: string }
> = {
  DRAFT: {
    label: "Draft",
    variant: "neutral",
    description: "Saved privately and not yet submitted for review.",
  },
  SUBMITTED: {
    label: "Submitted",
    variant: "info",
    description: "Waiting in the intake queue for review.",
  },
  UNDER_REVIEW: {
    label: "In Review",
    variant: "gold",
    description: "Currently being checked by the intake team.",
  },
  RETURNED: {
    label: "Needs Updates",
    variant: "warning",
    description: "Returned for corrections before resubmission.",
  },
  REJECTED: {
    label: "Rejected",
    variant: "danger",
    description: "Declined during intake review.",
  },
  REGISTERED: {
    label: "Active",
    variant: "success",
    description: "Registered and progressing through proceedings.",
  },
  PAUSED: {
    label: "On Hold",
    variant: "warning",
    description: "Proceedings paused and timelines frozen.",
  },
  WITHDRAWN: {
    label: "Withdrawn",
    variant: "neutral",
    description: "Closed and archived following withdrawal.",
  },
  SETTLED: {
    label: "Settled",
    variant: "success",
    description: "Resolved by mutual settlement and archived.",
  },
  CLOSED: {
    label: "Closed",
    variant: "dark",
    description: "Finalized and permanently archived.",
  },
};



export const PARTY_ROLE_LABELS: Record<PartyRole, string> = {
  CLAIMANT: "Claimant",
  RESPONDENT: "Borrower / Respondent",
  CO_BORROWER: "Co-Borrower",
  GUARANTOR: "Guarantor",
  CLAIMANT_COUNSEL: "Claimant Counsel",
  RESPONDENT_COUNSEL: "Respondent Counsel",
};

export const PARTY_ROLE_OPTIONS: Array<{ value: PartyRole; label: string }> = [
  { value: "CLAIMANT", label: "Claimant" },
  { value: "RESPONDENT", label: "Borrower / Respondent" },
  { value: "CO_BORROWER", label: "Co-Borrower" },
  { value: "GUARANTOR", label: "Guarantor" },
  { value: "CLAIMANT_COUNSEL", label: "Claimant Counsel" },
  { value: "RESPONDENT_COUNSEL", label: "Respondent Counsel" },
];

export const ASSIGNMENT_ROLE_LABELS: Record<AssignmentRole, string> = {
  PRIMARY: "Primary",
  CO_MANAGER: "Co-Manager",
};

export const DISPUTE_CATEGORY_OPTIONS = [
  "Personal Loan",
  "Business Loan",
  "Vehicle Finance",
  "MSME Credit",
  "Consumer Durable Loan",
  "Commercial Contract",
  "Supply Chain Finance",
  "Other",
] as const;

export const CASE_STAGE_LABELS: Record<number, string> = {
  0: "Intake",
  1: "Allocation & Upload",
  2: "Section 21 Notice",
  3: "Commencement",
  4: "Arbitrator & Sec 12(1)",
  5: "Tribunal & PO1",
  6: "Statement of Claim",
  7: "Defence Follow-up",
  8: "Interim Relief (Sec 17)",
  9: "Hearing Coordination",
  10: "Interim Orders",
  11: "Final Award (Sec 31)",
};

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PHONE_REGEX = /^[+\d][\d\s\-()]{6,31}$/;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function formatCurrency(
  amount: string | number | null | undefined,
  currency = "INR"
): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "—";

  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    }).format(numeric);
  } catch {
    return `${currency} ${numeric.toLocaleString("en-IN")}`;
  }
}

export function formatWaitDuration(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) return "—";
  const mins = Math.max(0, Math.floor((Date.now() - then) / 60_000));
  if (mins < 60) return `${mins}m waiting`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m waiting`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h waiting`;
}

export interface CaseFormParty {
  party_role: PartyRole;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  is_primary: boolean;
}

export interface CaseFormState {
  title: string;
  dispute_category: string;
  loan_id: string;
  claimant_org_id: string;
  claim_amount: string;
  interest_rate: string;
  currency: string;
  agreement_date: string;
  default_date: string;
  seat_of_arbitration: string;
  language: string;
  description: string;
  parties: CaseFormParty[];
}

export function createEmptyParty(
  role: PartyRole = "RESPONDENT",
  isPrimary = false
): CaseFormParty {
  return {
    party_role: role,
    full_name: "",
    email: "",
    phone: "",
    address: "",
    is_primary: isPrimary,
  };
}

export function createEmptyCaseForm(): CaseFormState {
  return {
    title: "",
    dispute_category: "Personal Loan",
    loan_id: "",
    claimant_org_id: "",
    claim_amount: "",
    interest_rate: "",
    currency: "INR",
    agreement_date: "",
    default_date: "",
    seat_of_arbitration: "New Delhi",
    language: "English",
    description: "",
    parties: [
      createEmptyParty("CLAIMANT", true),
      createEmptyParty("RESPONDENT", true),
    ],
  };
}

export function partyResponseToForm(p: CasePartyResponse): CaseFormParty {
  return {
    party_role: p.party_role,
    full_name: p.full_name,
    email: p.email ?? "",
    phone: p.phone ?? "",
    address: p.address ?? "",
    is_primary: p.is_primary,
  };
}

function normalizeOptionalString(val: string): string | null {
  const cleaned = val.trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function sanitizeParties(parties: CaseFormParty[]): CasePartyInput[] {
  return parties
    .filter((p) => p.full_name.trim().length > 0)
    .map((p) => ({
      party_role: p.party_role,
      full_name: p.full_name.trim(),
      email: normalizeOptionalString(p.email)?.toLowerCase() ?? null,
      phone: normalizeOptionalString(p.phone),
      address: normalizeOptionalString(p.address),
      is_primary: p.is_primary,
    }));
}

export function validateCaseForm(
  form: CaseFormState,
  mode: "draft" | "register" | "metadata_only"
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (form.title.trim().length < 3) {
    errors.title = "Enter a clear case title (at least 3 characters).";
  }
  if (form.dispute_category.trim().length < 2) {
    errors.dispute_category = "Select or enter a dispute category.";
  }

  if (mode !== "metadata_only" && form.claimant_org_id.trim()) {
    if (!isValidUuid(form.claimant_org_id)) {
      errors.claimant_org_id = "Enter a valid organization UUID.";
    }
  }

  const amountRaw = form.claim_amount.trim();
  if (mode === "register" && !amountRaw) {
    errors.claim_amount = "Claim amount is required to register a case.";
  } else if (amountRaw) {
    const num = Number(amountRaw);
    if (!Number.isFinite(num) || num < 0) {
      errors.claim_amount = "Enter a valid non-negative amount.";
    }
  }

  const rateRaw = form.interest_rate.trim();
  if (rateRaw) {
    const num = Number(rateRaw);
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      errors.interest_rate = "Interest rate must be between 0 and 100.";
    }
  }

  if (form.seat_of_arbitration.trim().length < 2) {
    errors.seat_of_arbitration = "Enter the seat of arbitration.";
  }
  if (form.language.trim().length < 2) {
    errors.language = "Enter the proceeding language.";
  }

  if (mode !== "metadata_only") {
    form.parties.forEach((p, idx) => {
      const hasAnyInput =
        p.full_name.trim() ||
        p.email.trim() ||
        p.phone.trim() ||
        p.address.trim();

      if (mode === "register" || hasAnyInput) {
        if (p.full_name.trim().length < 2) {
          errors[`party_${idx}_full_name`] =
            "Enter the party's full name (min 2 characters).";
        }
      }
      if (p.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())) {
        errors[`party_${idx}_email`] = "Enter a valid email address.";
      }
      if (p.phone.trim() && !PHONE_REGEX.test(p.phone.trim())) {
        errors[`party_${idx}_phone`] = "Enter a valid phone number.";
      }
    });

    if (mode === "register") {
      const validParties = sanitizeParties(form.parties);
      const roles = new Set(validParties.map((p) => p.party_role));
      if (!roles.has("CLAIMANT")) {
        errors.parties = "Add at least one Claimant before registering.";
      } else if (!roles.has("RESPONDENT")) {
        errors.parties = "Add at least one Borrower / Respondent before registering.";
      }
    }
  }

  return errors;
}

export function buildCreatePayload(
  form: CaseFormState
): CaseDraftCreateRequest {
  const claimAmt = form.claim_amount.trim();
  const intRate = form.interest_rate.trim();
  return {
    title: form.title.trim(),
    dispute_category: form.dispute_category.trim(),
    loan_id: normalizeOptionalString(form.loan_id)?.toUpperCase() ?? null,
    claimant_org_id: normalizeOptionalString(form.claimant_org_id),
    claim_amount: claimAmt ? Number(claimAmt).toFixed(2) : null,
    interest_rate: intRate ? Number(intRate).toFixed(2) : null,
    currency: (form.currency.trim() || "INR").toUpperCase().slice(0, 3),
    agreement_date: normalizeOptionalString(form.agreement_date),
    default_date: normalizeOptionalString(form.default_date),
    seat_of_arbitration: form.seat_of_arbitration.trim() || "New Delhi",
    language: form.language.trim() || "English",
    description: normalizeOptionalString(form.description),
    parties: sanitizeParties(form.parties),
  };
}

export function buildUpdatePayload(
  form: CaseFormState,
  allowImmutableFields: boolean
): CaseUpdateRequest {
  const claimAmt = form.claim_amount.trim();
  const intRate = form.interest_rate.trim();

  const payload: CaseUpdateRequest = {
    title: form.title.trim(),
    dispute_category: form.dispute_category.trim(),
    claim_amount: claimAmt ? Number(claimAmt).toFixed(2) : null,
    interest_rate: intRate ? Number(intRate).toFixed(2) : null,
    agreement_date: normalizeOptionalString(form.agreement_date),
    default_date: normalizeOptionalString(form.default_date),
    seat_of_arbitration: form.seat_of_arbitration.trim() || "New Delhi",
    language: form.language.trim() || "English",
    description: normalizeOptionalString(form.description),
  };

  if (allowImmutableFields) {
    payload.loan_id =
      normalizeOptionalString(form.loan_id)?.toUpperCase() ?? null;
    payload.claimant_org_id = normalizeOptionalString(form.claimant_org_id);
    payload.parties = sanitizeParties(form.parties);
  }

  return payload;
}

export function toIstDayStartIso(dateStr: string): string | undefined {
  const clean = dateStr.trim();
  return clean ? `${clean}T00:00:00+05:30` : undefined;
}

export function toIstDayEndIso(dateStr: string): string | undefined {
  const clean = dateStr.trim();
  return clean ? `${clean}T23:59:59+05:30` : undefined;
}