export type JobStatus =
  | "QUEUED"
  | "RUNNING"
  | "PARTIAL"
  | "COMPLETED"
  | "FAILED";

export const ACTIVE_JOB_STATUSES: ReadonlySet<string> = new Set([
  "QUEUED",
  "RUNNING",
]);

export function isJobActive(status?: string | null): boolean {
  return Boolean(status && ACTIVE_JOB_STATUSES.has(status));
}

export interface JobStatusResponse {
  id: string;
  celery_task_id: string;
  idempotency_key: string | null;
  job_type: string;
  queue_name: string;
  entity_type: string | null;
  entity_id: string | null;
  triggered_by_id: string | null;
  status: JobStatus;
  progress_pct: number;
  total_count: number;
  processed_count: number;
  success_count: number;
  failed_count: number;
  attempts: number;
  max_attempts: number;
  result_summary: Record<string, unknown> | null;
  error_summary: Record<string, unknown> | null;
  last_error: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
  started_at_ist: string;
  finished_at_ist: string;
  created_at_ist: string;
}

export interface JobListResponse {
  items: JobStatusResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface JobListParams {
  status?: JobStatus;
  job_type?: string;
  entity_id?: string;
  limit?: number;
  offset?: number;
}