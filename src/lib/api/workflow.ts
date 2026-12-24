import type {
  StageActionReasonRequest,
  WorkflowOverrideRequest,
  WorkflowOverviewResponse,
} from "@/types/workflow";
import { apiClient } from "./client";

function basePath(caseId: string): string {
  return `/cases/${encodeURIComponent(caseId)}/workflow`;
}

export const workflowApi = {
  async initialize(caseId: string): Promise<WorkflowOverviewResponse> {
    const { data } = await apiClient.post<WorkflowOverviewResponse>(
      `${basePath(caseId)}/initialize`
    );
    return data;
  },

  async getOverview(caseId: string): Promise<WorkflowOverviewResponse> {
    const { data } = await apiClient.get<WorkflowOverviewResponse>(
      basePath(caseId)
    );
    return data;
  },

  async startStage(
    caseId: string,
    stageNo: number
  ): Promise<WorkflowOverviewResponse> {
    const { data } = await apiClient.post<WorkflowOverviewResponse>(
      `${basePath(caseId)}/stages/${stageNo}/start`
    );
    return data;
  },

  async completeStage(
    caseId: string,
    stageNo: number
  ): Promise<WorkflowOverviewResponse> {
    const { data } = await apiClient.post<WorkflowOverviewResponse>(
      `${basePath(caseId)}/stages/${stageNo}/complete`
    );
    return data;
  },

  async skipStage08(
    caseId: string,
    payload: StageActionReasonRequest
  ): Promise<WorkflowOverviewResponse> {
    const { data } = await apiClient.post<WorkflowOverviewResponse>(
      `${basePath(caseId)}/stage-08/skip`,
      { reason: payload.reason.trim() }
    );
    return data;
  },

  async overrideStage(
    caseId: string,
    payload: WorkflowOverrideRequest
  ): Promise<WorkflowOverviewResponse> {
    const { data } = await apiClient.post<WorkflowOverviewResponse>(
      `${basePath(caseId)}/override`,
      {
        target_stage: payload.target_stage,
        reason: payload.reason.trim(),
      }
    );
    return data;
  },
};