export type StageStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "SKIPPED"
  | "OVERRIDDEN";

export type StageAction =
  | "START"
  | "COMPLETE"
  | "SKIP_STAGE_08"
  | "OVERRIDE";

export interface StageStateResponse {
  stage_no: number;
  milestone_code: string;
  status: StageStatus;
  sla_due_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  skipped_reason: string | null;
}

export interface StageTransitionResponse {
  id: string;
  from_stage: number | null;
  to_stage: number;
  action: StageAction;
  actor_staff_code_snapshot: string | null;
  reason: string;
  created_at: string;
}

export interface WorkflowOverviewResponse {
  case_id: string;
  current_stage: number;
  rollup_badge: string;
  stages: StageStateResponse[];
  transitions: StageTransitionResponse[];
  workflow: WorkflowOverviewResponse | null | undefined;
}

export interface StageActionReasonRequest {
  reason: string;
}

export interface WorkflowOverrideRequest {
  target_stage: number;
  reason: string;
}