import type {
  CaseManagerAdminCreate,
  CaseManagerAdminUpdate,
  CaseManagerCasesParams,
  CaseManagerCasesResponse,
  CaseManagerCreateResponse,
  CaseManagerDetailResponse,
  CaseManagerListParams,
  CaseManagerListResponse,
  CaseManagerMeDashboardResponse,
  CaseManagerUpdateResponse,
  TeamMonitoringResponse,
} from "@/types/caseManagers";
import { apiClient } from "./client";

function cleanQueryParams<T extends object>(params?: T): Record<string, unknown> {
  if (!params) return {};
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export const caseManagersApi = {
  async create(
    payload: CaseManagerAdminCreate
  ): Promise<CaseManagerCreateResponse> {
    const { data } = await apiClient.post<CaseManagerCreateResponse>(
      "/admin/case-managers",
      payload
    );
    return data;
  },

  async list(
    params?: CaseManagerListParams
  ): Promise<CaseManagerListResponse> {
    const { data } = await apiClient.get<CaseManagerListResponse>(
      "/admin/case-managers",
      { params: cleanQueryParams(params) }
    );
    return data;
  },

  async getTeamMonitoring(): Promise<TeamMonitoringResponse> {
    const { data } = await apiClient.get<TeamMonitoringResponse>(
      "/admin/case-managers/team/monitoring"
    );
    return data;
  },

  async getDetail(userId: string): Promise<CaseManagerDetailResponse> {
    const { data } = await apiClient.get<CaseManagerDetailResponse>(
      `/admin/case-managers/${encodeURIComponent(userId)}`
    );
    return data;
  },

  async update(
    userId: string,
    payload: CaseManagerAdminUpdate
  ): Promise<CaseManagerUpdateResponse> {
    const { data } = await apiClient.patch<CaseManagerUpdateResponse>(
      `/admin/case-managers/${encodeURIComponent(userId)}`,
      payload
    );
    return data;
  },

  async listCases(
    userId: string,
    params?: CaseManagerCasesParams
  ): Promise<CaseManagerCasesResponse> {
    const { data } = await apiClient.get<CaseManagerCasesResponse>(
      `/admin/case-managers/${encodeURIComponent(userId)}/cases`,
      { params: cleanQueryParams(params) }
    );
    return data;
  },

  async getMyDashboard(): Promise<CaseManagerMeDashboardResponse> {
    const { data } = await apiClient.get<CaseManagerMeDashboardResponse>(
      "/case-manager/me/dashboard"
    );
    return data;
  },
};