import type {
  JobListParams,
  JobListResponse,
  JobStatusResponse,
} from "@/types/jobs";
import { apiClient } from "./client";

export const jobsApi = {
  async listJobs(params?: JobListParams): Promise<JobListResponse> {
    const { data } = await apiClient.get<JobListResponse>("/admin/jobs", {
      params,
    });
    return data;
  },

  async getJobByTaskId(taskId: string): Promise<JobStatusResponse> {
    const { data } = await apiClient.get<JobStatusResponse>(
      `/admin/jobs/by-task/${encodeURIComponent(taskId)}`
    );
    return data;
  },

  async getJobById(jobId: string): Promise<JobStatusResponse> {
    const { data } = await apiClient.get<JobStatusResponse>(
      `/admin/jobs/${encodeURIComponent(jobId)}`
    );
    return data;
  },
};