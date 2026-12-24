import type {
  CaseAssignManagerRequest,
  CaseAssignmentResponse,
  CaseDetailResponse,
  CaseDirectRegisterRequest,
  CaseDraftCreateRequest,
  CaseListParams,
  CaseListResponse,
  CaseMessageResponse,
  CaseReassignManagerRequest,
  CaseUpdateRequest,
} from "@/types/cases";
import { apiClient } from "./client";

function cleanQueryParams<T extends object>(params?: T): Record<string, unknown> {
  if (!params) return {};
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export const casesApi = {
  async createDraft(payload: CaseDraftCreateRequest): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>("/cases/drafts", payload);
    return data;
  },

  async registerDirect(payload: CaseDirectRegisterRequest): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>("/cases/register", payload);
    return data;
  },

  async listCases(params?: CaseListParams): Promise<CaseListResponse> {
    const { data } = await apiClient.get<CaseListResponse>("/cases", {
      params: cleanQueryParams(params),
    });
    return data;
  },

  async listReviewQueue(params?: {
    limit?: number;
    offset?: number;
  }): Promise<CaseListResponse> {
    const { data } = await apiClient.get<CaseListResponse>("/cases/review-queue", {
      params: cleanQueryParams(params),
    });
    return data;
  },

  async getCase(caseId: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.get<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}`
    );
    return data;
  },

  async updateCase(
    caseId: string,
    payload: CaseUpdateRequest
  ): Promise<CaseDetailResponse> {
    const { data } = await apiClient.patch<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}`,
      payload
    );
    return data;
  },

  async submitCase(caseId: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/submit`
    );
    return data;
  },

  async startReview(caseId: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/review/start`
    );
    return data;
  },

  async approveReview(
    caseId: string,
    reviewNotes?: string | null
  ): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/review/approve`,
      reviewNotes?.trim() ? { review_notes: reviewNotes.trim() } : {}
    );
    return data;
  },

  async returnReview(
    caseId: string,
    reviewNotes: string
  ): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/review/return`,
      { review_notes: reviewNotes.trim() }
    );
    return data;
  },

  async rejectReview(caseId: string, reason: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/review/reject`,
      { reason: reason.trim() }
    );
    return data;
  },

  async assignManager(
    caseId: string,
    payload: CaseAssignManagerRequest
  ): Promise<CaseAssignmentResponse> {
    const { data } = await apiClient.post<CaseAssignmentResponse>(
      `/cases/${encodeURIComponent(caseId)}/assignments`,
      payload
    );
    return data;
  },

  async reassignPrimaryManager(
    caseId: string,
    payload: CaseReassignManagerRequest
  ): Promise<CaseAssignmentResponse> {
    const { data } = await apiClient.post<CaseAssignmentResponse>(
      `/cases/${encodeURIComponent(caseId)}/assignments/reassign`,
      payload
    );
    return data;
  },

  async unassignManager(
    caseId: string,
    assignmentId: string,
    reason: string
  ): Promise<CaseMessageResponse> {
    const { data } = await apiClient.delete<CaseMessageResponse>(
      `/cases/${encodeURIComponent(caseId)}/assignments/${encodeURIComponent(assignmentId)}`,
      { params: { reason: reason.trim() } }
    );
    return data;
  },

  async getAssignmentHistory(caseId: string): Promise<CaseAssignmentResponse[]> {
    const { data } = await apiClient.get<CaseAssignmentResponse[]>(
      `/cases/${encodeURIComponent(caseId)}/assignments/history`
    );
    return data;
  },

  async pauseCase(caseId: string, reason: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/pause`,
      { reason: reason.trim() }
    );
    return data;
  },

  async resumeCase(caseId: string, reason: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/resume`,
      { reason: reason.trim() }
    );
    return data;
  },

  async withdrawCase(caseId: string, reason: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/withdraw`,
      { reason: reason.trim() }
    );
    return data;
  },

  async settleCase(caseId: string, reason: string): Promise<CaseDetailResponse> {
    const { data } = await apiClient.post<CaseDetailResponse>(
      `/cases/${encodeURIComponent(caseId)}/settle`,
      { reason: reason.trim() }
    );
    return data;
  },

  async softDeleteCase(caseId: string, reason: string): Promise<CaseMessageResponse> {
    const { data } = await apiClient.delete<CaseMessageResponse>(
      `/cases/${encodeURIComponent(caseId)}`,
      { params: { reason: reason.trim() } }
    );
    return data;
  },
};