"use client";

import { useQuery } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api/jobs";
import { isJobActive, type JobListParams } from "@/types/jobs";

interface UseJobStatusOptions {
  jobId?: string | null;
  taskId?: string | null;
  enabled?: boolean;
  pollIntervalMs?: number;
}

export function useJobStatus({
  jobId,
  taskId,
  enabled = true,
  pollIntervalMs = 2500,
}: UseJobStatusOptions) {
  const targetId = jobId ?? taskId ?? null;
  const mode = jobId ? "id" : "task";

  return useQuery({
    queryKey: ["admin-job", mode, targetId],
    enabled: Boolean(enabled && targetId),
    queryFn: () =>
      mode === "id"
        ? jobsApi.getJobById(targetId!)
        : jobsApi.getJobByTaskId(targetId!),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return !status || isJobActive(status) ? pollIntervalMs : false;
    },
  });
}

interface UseRecentJobsOptions {
  enabled?: boolean;
  params?: JobListParams;
  activePollMs?: number;
  idlePollMs?: number;
}

export function useRecentJobs({
  enabled = true,
  params = { limit: 10, offset: 0 },
  activePollMs = 3000,
  idlePollMs = 30_000,
}: UseRecentJobsOptions = {}) {
  return useQuery({
    queryKey: ["admin-jobs-list", params],
    enabled,
    queryFn: () => jobsApi.listJobs(params),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      const hasRunning = items.some((job) => isJobActive(job.status));
      return hasRunning ? activePollMs : idlePollMs;
    },
  });
}