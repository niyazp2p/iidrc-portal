import type {
  BulkActionResultResponse,
  BulkAssignManagerRequest,
  BulkNoticesRequest,
  BulkStageAdvanceRequest,
  CaseCsvExportParams,
} from "@/types/caseImports";
import { apiClient } from "./client";

export const bulkCasesApi = {
  async exportCsv(params?: CaseCsvExportParams): Promise<Blob> {
    const query: Record<string, unknown> = {};
    if (params?.case_ids && params.case_ids.length > 0) {
      query.case_ids = params.case_ids;
    }
    if (params?.status) query.status = params.status;
    if (params?.claimant_org_id) query.claimant_org_id = params.claimant_org_id;

    const { data } = await apiClient.get<Blob>("/cases/export/csv", {
      params: query,
      responseType: "blob",
      paramsSerializer: {
        indexes: null, // FastAPI expects ?case_ids=a&case_ids=b
      },
    });
    return data;
  },

  async bulkAssignManager(
    payload: BulkAssignManagerRequest
  ): Promise<BulkActionResultResponse> {
    const { data } = await apiClient.post<BulkActionResultResponse>(
      "/cases/bulk/assign-manager",
      payload
    );
    return data;
  },

  async bulkStageAdvance(
    payload: BulkStageAdvanceRequest
  ): Promise<BulkActionResultResponse> {
    const { data } = await apiClient.post<BulkActionResultResponse>(
      "/cases/bulk/stage-advance",
      payload
    );
    return data;
  },

  async bulkNotices(
    payload: BulkNoticesRequest
  ): Promise<BulkActionResultResponse> {
    const { data } = await apiClient.post<BulkActionResultResponse>(
      "/cases/bulk/notices",
      payload
    );
    return data;
  },
};