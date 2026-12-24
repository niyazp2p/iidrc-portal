import type { BadgeVariant } from "@/components/ui";
import type {
  StageAction,
  StageStateResponse,
  StageStatus,
} from "@/types/workflow";

export interface StageCatalogMeta {
  stageNo: number;
  milestoneCode: string;
  title: string;
  description: string;
  slaDays: number;
  requiredDocType: string | null;
  requiredDocLabel: string | null;
  optional?: boolean;
  neutralityRequiredToStart?: boolean;
  neutralityRequiredToComplete?: boolean;
}

export const STAGE_CATALOG_META: Record<number, StageCatalogMeta> = {
  1: {
    stageNo: 1,
    milestoneCode: "ALLOCATION_UPLOAD",
    title: "Case Allocation & Upload",
    description: "Assign case coordinator and upload the base loan agreement.",
    slaDays: 3,
    requiredDocType: "LOAN_AGREEMENT",
    requiredDocLabel: "Loan Agreement",
  },
  2: {
    stageNo: 2,
    milestoneCode: "SEC_21_NOTICE",
    title: "Section 21 Notice",
    description: "Issue and archive the arbitration invocation notice.",
    slaDays: 7,
    requiredDocType: "SEC_21_NOTICE",
    requiredDocLabel: "Section 21 Notice",
  },
  3: {
    stageNo: 3,
    milestoneCode: "COMMENCEMENT",
    title: "Commencement Of Arbitration Proceedings",
    description: "Record formal commencement memo for the dispute dossier.",
    slaDays: 3,
    requiredDocType: "COMMENCEMENT_MEMO",
    requiredDocLabel: "Commencement Memo",
  },
  4: {
    stageNo: 4,
    milestoneCode: "ARBITRATOR_SEC_12",
    title: "Appointment of Arbitrator",
    description: "Appoint neutral and record signed impartiality declaration.",
    slaDays: 7,
    requiredDocType: "SEC_12_DECL",
    requiredDocLabel: "Section 12(1) Declaration",
    neutralityRequiredToComplete: true,
  },
  5: {
    stageNo: 5,
    milestoneCode: "TRIBUNAL_PO1",
    title: "Constitution of Tribunal",
    description: "Issue Procedural Order No. 1 setting schedule and rules.",
    slaDays: 7,
    requiredDocType: "PO1",
    requiredDocLabel: "Procedural Order No. 1",
    neutralityRequiredToStart: true,
    neutralityRequiredToComplete: true,
  },
  6: {
    stageNo: 6,
    milestoneCode: "STATEMENT_OF_CLAIM",
    title: "Statement of Claim",
    description: "Receive claimant pleadings and supporting evidence bundle.",
    slaDays: 14,
    requiredDocType: "SOC",
    requiredDocLabel: "Statement of Claim",
    neutralityRequiredToStart: true,
    neutralityRequiredToComplete: true,
  },
  7: {
    stageNo: 7,
    milestoneCode: "DEFENCE_FOLLOWUP",
    title: "Defence Follow-up",
    description: "Track respondent defence filing and follow-up reminders.",
    slaDays: 14,
    requiredDocType: null,
    requiredDocLabel: null,
    neutralityRequiredToStart: true,
    neutralityRequiredToComplete: true,
  },
  8: {
    stageNo: 8,
    milestoneCode: "INTERIM_RELIEF_SEC_17",
    title: "Interim Relief Application",
    description: "Optional stage for interim relief applications or skip with reason.",
    slaDays: 10,
    requiredDocType: null,
    requiredDocLabel: null,
    optional: true,
    neutralityRequiredToStart: true,
    neutralityRequiredToComplete: true,
  },
  9: {
    stageNo: 9,
    milestoneCode: "HEARING_COORDINATION",
    title: "Hearings",
    description: "Schedule and conduct online hearings with both parties.",
    slaDays: 14,
    requiredDocType: null,
    requiredDocLabel: null,
    neutralityRequiredToStart: true,
    neutralityRequiredToComplete: true,
  },
  10: {
    stageNo: 10,
    milestoneCode: "INTERIM_ORDERS",
    title: "Interim Orders",
    description: "Issue procedural directions, adjournments, or interim orders.",
    slaDays: 7,
    requiredDocType: null,
    requiredDocLabel: null,
    neutralityRequiredToStart: true,
    neutralityRequiredToComplete: true,
  },
  11: {
    stageNo: 11,
    milestoneCode: "FINAL_AWARD_SEC_31",
    title: "Final Award (Sec 31)",
    description: "Upload signed final award and permanently seal the Case Vault.",
    slaDays: 15,
    requiredDocType: "FINAL_AWARD",
    requiredDocLabel: "Final Award",
    neutralityRequiredToStart: true,
    neutralityRequiredToComplete: true,
  },
};

export const STAGE_STATUS_META: Record<
  StageStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: "Pending", variant: "neutral" },
  IN_PROGRESS: { label: "In progress", variant: "gold" },
  COMPLETED: { label: "Completed", variant: "success" },
  SKIPPED: { label: "Skipped", variant: "warning" },
  OVERRIDDEN: { label: "Overridden", variant: "dark" },
};

export const STAGE_ACTION_META: Record<
  StageAction,
  { label: string; variant: BadgeVariant }
> = {
  START: { label: "Started", variant: "info" },
  COMPLETE: { label: "Completed", variant: "success" },
  SKIP_STAGE_08: { label: "Skipped", variant: "warning" },
  OVERRIDE: { label: "Override", variant: "dark" },
};

export function getRollupBadgeVariant(rollup: string): BadgeVariant {
  const norm = rollup.trim().toLowerCase();
  if (norm.includes("closed")) return "dark";
  if (norm.includes("hearing")) return "gold";
  if (norm.includes("neutral")) return "success";
  if (norm.includes("notice")) return "info";
  return "neutral";
}

export function getStageMeta(stageNo: number): StageCatalogMeta {
  return (
    STAGE_CATALOG_META[stageNo] ?? {
      stageNo,
      milestoneCode: `STAGE_${String(stageNo).padStart(2, "0")}`,
      title: `Stage ${String(stageNo).padStart(2, "0")}`,
      description: "Arbitration workflow milestone.",
      slaDays: 7,
      requiredDocType: null,
      requiredDocLabel: null,
    }
  );
}

export function getSlaBadgeInfo(
  stage: StageStateResponse,
  nowMs: number | null,
  options: { isPaused?: boolean; isArchived?: boolean }
): { label: string; variant: BadgeVariant } | null {
  if (
    !stage.sla_due_at ||
    nowMs === null ||
    stage.status === "COMPLETED" ||
    stage.status === "SKIPPED" ||
    options.isArchived
  ) {
    return null;
  }

  if (options.isPaused) {
    return { label: "SLA paused", variant: "warning" };
  }

  const dueMs = new Date(stage.sla_due_at).getTime();
  if (Number.isNaN(dueMs)) return null;

  const diffMs = dueMs - nowMs;
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffMs < 0) {
    const overdueDays = Math.max(1, Math.ceil(Math.abs(diffHours) / 24));
    return { label: `${overdueDays}d overdue`, variant: "danger" };
  }
  if (diffHours <= 48) {
    if (diffHours < 24) {
      return { label: "Due today", variant: "warning" };
    }
    return { label: "Due soon", variant: "warning" };
  }
  return null;
}