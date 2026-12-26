import type {
  ArbitratorAssignmentResponse,
  ArbitratorCaseAssignmentSummary,
  ArbitratorInviteRequest,
  ArbitratorRespondRequest,
  ArbitratorWorkloadParams,
  ArbitratorWorkloadResponse,
  NeutralityDeclarationResponse,
} from "@/types/arbitrators";
import { apiClient } from "./client";
import { platformUsersApi } from "./platformUsers";

function basePath(caseId: string): string {
  return `/cases/${encodeURIComponent(caseId)}/arbitrator`;
}

export interface UploadDeclarationParams {
  file: File;
  disclosureNotes?: string | null;
  onUploadProgress?: (percent: number) => void;
}

export const arbitratorsApi = {
  async invite(
    caseId: string,
    payload: ArbitratorInviteRequest
  ): Promise<ArbitratorAssignmentResponse> {
    const { data } = await apiClient.post<ArbitratorAssignmentResponse>(
      `${basePath(caseId)}/invite`,
      {
        arbitrator_user_id: payload.arbitrator_user_id,
        expertise_matched: payload.expertise_matched?.trim() || null,
        reason: payload.reason?.trim() || null,
      }
    );
    return data;
  },

  async respond(
    caseId: string,
    payload: ArbitratorRespondRequest
  ): Promise<ArbitratorAssignmentResponse> {
    const { data } = await apiClient.post<ArbitratorAssignmentResponse>(
      `${basePath(caseId)}/respond`,
      {
        decision: payload.decision,
        reason: payload.reason?.trim() || null,
      }
    );
    return data;
  },

  async uploadDeclaration(
    caseId: string,
    { file, disclosureNotes, onUploadProgress }: UploadDeclarationParams
  ): Promise<ArbitratorAssignmentResponse> {
    const formData = new FormData();
    formData.append("file", file);
    if (disclosureNotes && disclosureNotes.trim().length > 0) {
      formData.append("disclosure_notes", disclosureNotes.trim());
    }

    const { data } = await apiClient.post<ArbitratorAssignmentResponse>(
      `${basePath(caseId)}/declaration`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60_000,
        onUploadProgress: onUploadProgress
          ? (event) => {
              if (event.total && event.total > 0) {
                const pct = Math.min(
                  100,
                  Math.round((event.loaded / event.total) * 100)
                );
                onUploadProgress(pct);
              }
            }
          : undefined,
      }
    );
    return data;
  },

  async getDeclaration(caseId: string): Promise<NeutralityDeclarationResponse> {
    const { data } = await apiClient.get<NeutralityDeclarationResponse>(
      `${basePath(caseId)}/declaration`
    );
    return data;
  },

  async getWorkload(
    params?: ArbitratorWorkloadParams
  ): Promise<ArbitratorWorkloadResponse> {
    const clean: Record<string, unknown> = {};
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== "") clean[k] = v;
      }
    }

    try {
      const { data } = await apiClient.get<ArbitratorWorkloadResponse>(
        "/admin/arbitrators/workload",
        { params: clean }
      );
      return data;
    } catch (err: unknown) {
      const status =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof (err as { response?: { status?: number } }).response?.status ===
          "number"
          ? (err as { response: { status: number } }).response.status
          : 0;

      // Fallback directory view until backend /admin/arbitrators/workload is deployed
      if (status === 404) {
        const dir = await platformUsersApi.listArbitrators({
          search: params?.search,
          expertise_tag: params?.expertise_tag,
          empanelment_status: params?.empanelment_status,
          limit: params?.limit ?? 25,
          offset: params?.offset ?? 0,
        });
        const items = dir.items.map((item) => ({
          user_id: item.user_id,
          profile_id: item.profile_id,
          email: item.email,
          full_name: item.full_name,
          phone: item.phone,
          staff_code: item.staff_code,
          user_status: item.user_status,
          expertise_tags: item.expertise_tags ?? [],
          qualification: item.qualification,
          bar_council_no: item.bar_council_no,
          years_experience: item.years_experience,
          city: item.city,
          state: item.state,
          empanelment_status: item.empanelment_status,
          is_active: item.is_active,
          max_active_cases: item.max_active_cases,
          active_load: 0,
          utilization_pct: 0,
          invited_count: 0,
          accepted_count: 0,
          declined_count: 0,
          recused_count: 0,
          removed_count: 0,
          pending_declarations_count: 0,
          last_activity_at: item.last_login_at,
        }));
        const activeOnPanel = items.filter(
          (i) => i.is_active && i.empanelment_status === "ACTIVE"
        ).length;
        return {
          items,
          total: dir.total,
          limit: dir.limit,
          offset: dir.offset,
          summary: {
            total_empanelled: dir.total,
            active_on_panel: activeOnPanel,
            pending_declarations: 0,
            avg_utilization_pct: 0,
          },
        };
      }
      throw err;
    }
  },

  async listAssignments(
    userId: string
  ): Promise<ArbitratorCaseAssignmentSummary[]> {
    try {
      const { data } = await apiClient.get<ArbitratorCaseAssignmentSummary[]>(
        `/admin/arbitrators/${encodeURIComponent(userId)}/assignments`
      );
      return data;
    } catch (err: unknown) {
      const status =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof (err as { response?: { status?: number } }).response?.status ===
          "number"
          ? (err as { response: { status: number } }).response.status
          : 0;
      if (status === 404) return [];
      throw err;
    }
  },
};