import type {
  ArtifactPreviewResponse,
  BatchActionResponse,
  BatchAssignManagerRequest,
  BatchVerificationReportResponse,
  BulkCaseFolderAssignRequest,
  BulkCaseFolderAssignResponse,
  BulkCaseFolderCreateRequest,
  BulkCaseFolderDetailResponse,
  BulkCaseFolderListResponse,
  BulkCaseFolderSummary,
  BulkFolderStatus,
  CaseImportBatchStatus,
  CaseImportRowStatus,
  ConfirmBatchRequest,
  ConfirmBatchResponse,
  ImportBatchCreateResponse,
  ImportBatchListParams,
  ImportBatchListResponse,
  ImportBatchSummary,
  ImportMessageCreateRequest,
  ImportMessageListResponse,
  ImportMessageResponse,
  ImportRowListResponse,
  ImportRowPatchRequest,
  ImportRowResponse,
  OrgBulkRequestResubmitResponse,
  RevalidateResponse,
  RowPdfMatchStatus,
  ZipReportResponse,
  ZipUploadQueuedResponse,
} from "@/types/caseImports";
import { apiClient } from "./client";

const BASE = "/case-imports";

function cleanParams(params?: Record<string, unknown>): Record<string, unknown> {
  if (!params) return {};
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export const caseImportsApi = {
  async downloadTemplate(mode: "simple" | "full" = "simple"): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(`${BASE}/template`, {
      params: { mode },
      responseType: "blob",
    });
    return data;
  },

  async uploadBatch(params: {
    file: File;
    clientOrgId?: string | null;
    onUploadProgress?: (pct: number) => void;
  }): Promise<ImportBatchCreateResponse> {
    const formData = new FormData();
    formData.append("file", params.file);
    if (params.clientOrgId && params.clientOrgId.trim()) {
      formData.append("client_org_id", params.clientOrgId.trim());
    }

    const { data } = await apiClient.post<ImportBatchCreateResponse>(
      `${BASE}/upload`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 90_000,
        onUploadProgress: params.onUploadProgress
          ? (event) => {
              if (event.total && event.total > 0) {
                params.onUploadProgress!(
                  Math.min(100, Math.round((event.loaded / event.total) * 100))
                );
              }
            }
          : undefined,
      }
    );
    return data;
  },

  async createOrgRequest(params: {
    excelFile: File;
    zipFile?: File | null;
    folderTitle?: string | null;
    notes?: string | null;
    onUploadProgress?: (pct: number) => void;
  }): Promise<ImportBatchCreateResponse> {
    const formData = new FormData();
    formData.append("excel_file", params.excelFile);
    if (params.zipFile) {
      formData.append("zip_file", params.zipFile);
    }
    if (params.folderTitle?.trim()) {
      formData.append("folder_title", params.folderTitle.trim());
    }
    if (params.notes?.trim()) {
      formData.append("notes", params.notes.trim());
    }

    const { data } = await apiClient.post<ImportBatchCreateResponse>(
      `${BASE}/requests`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 300_000,
        onUploadProgress: params.onUploadProgress
          ? (event) => {
              if (event.total && event.total > 0) {
                params.onUploadProgress!(
                  Math.min(100, Math.round((event.loaded / event.total) * 100))
                );
              }
            }
          : undefined,
      }
    );
    return data;
  },

  async listMyRequests(params?: {
    status?: CaseImportBatchStatus;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<ImportBatchListResponse> {
    const { data } = await apiClient.get<ImportBatchListResponse>(
      `${BASE}/my-requests`,
      { params: cleanParams(params) }
    );
    return data;
  },

  async resubmitRequest(
    batchId: string,
    params: {
      excelFile?: File | null;
      zipFile?: File | null;
      notes?: string | null;
      onUploadProgress?: (pct: number) => void;
    }
  ): Promise<OrgBulkRequestResubmitResponse> {
    const formData = new FormData();
    if (params.excelFile) formData.append("excel_file", params.excelFile);
    if (params.zipFile) formData.append("zip_file", params.zipFile);
    if (params.notes?.trim()) formData.append("notes", params.notes.trim());

    const { data } = await apiClient.post<OrgBulkRequestResubmitResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/resubmit`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 300_000,
        onUploadProgress: params.onUploadProgress
          ? (event) => {
              if (event.total && event.total > 0) {
                params.onUploadProgress!(
                  Math.min(100, Math.round((event.loaded / event.total) * 100))
                );
              }
            }
          : undefined,
      }
    );
    return data;
  },

  async listBatches(params?: ImportBatchListParams): Promise<ImportBatchListResponse> {
    const { data } = await apiClient.get<ImportBatchListResponse>(BASE, {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },

  async listArchivedBatches(params?: {
    limit?: number;
    offset?: number;
  }): Promise<ImportBatchListResponse> {
    const { data } = await apiClient.get<ImportBatchListResponse>(
      `${BASE}/archived`,
      { params: cleanParams(params) }
    );
    return data;
  },

  async getBatch(batchId: string): Promise<ImportBatchSummary> {
    const { data } = await apiClient.get<ImportBatchSummary>(
      `${BASE}/${encodeURIComponent(batchId)}`
    );
    return data;
  },

  async assignManager(
    batchId: string,
    payload: BatchAssignManagerRequest
  ): Promise<ImportBatchSummary> {
    const { data } = await apiClient.patch<ImportBatchSummary>(
      `${BASE}/${encodeURIComponent(batchId)}/assign-manager`,
      payload
    );
    return data;
  },

  async listRows(
    batchId: string,
    params?: {
      validation_status?: CaseImportRowStatus;
      pdf_match_status?: RowPdfMatchStatus;
      limit?: number;
      offset?: number;
    }
  ): Promise<ImportRowListResponse> {
    const { data } = await apiClient.get<ImportRowListResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/rows`,
      { params: cleanParams(params) }
    );
    return data;
  },

  async patchRow(
    batchId: string,
    rowNumber: number,
    payload: ImportRowPatchRequest
  ): Promise<ImportRowResponse> {
    const { data } = await apiClient.patch<ImportRowResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/rows/${rowNumber}`,
      payload
    );
    return data;
  },

  async revalidate(batchId: string): Promise<RevalidateResponse> {
    const { data } = await apiClient.post<RevalidateResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/revalidate`
    );
    return data;
  },

  async verifyBatch(batchId: string): Promise<BatchVerificationReportResponse> {
    const { data } = await apiClient.post<BatchVerificationReportResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/verify`
    );
    return data;
  },

  async downloadValidationReport(
    batchId: string,
    format: "json" | "csv" = "csv"
  ): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(
      `${BASE}/${encodeURIComponent(batchId)}/validation-report`,
      {
        params: { format },
        responseType: "blob",
      }
    );
    return data;
  },

  async requestChanges(batchId: string, reason: string): Promise<BatchActionResponse> {
    const { data } = await apiClient.post<BatchActionResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/request-changes`,
      { reason: reason.trim() }
    );
    return data;
  },

  async rejectBatch(batchId: string, reason: string): Promise<BatchActionResponse> {
    const { data } = await apiClient.post<BatchActionResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/reject`,
      { reason: reason.trim() }
    );
    return data;
  },

  async confirmBatch(
    batchId: string,
    payload?: ConfirmBatchRequest
  ): Promise<ConfirmBatchResponse> {
    const { data } = await apiClient.post<ConfirmBatchResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/confirm`,
      payload ?? {}
    );
    return data;
  },

  async archiveBatch(batchId: string, reason: string): Promise<BatchActionResponse> {
    const { data } = await apiClient.post<BatchActionResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/archive`,
      { reason: reason.trim() }
    );
    return data;
  },

  async restoreBatch(batchId: string, reason: string): Promise<BatchActionResponse> {
    const { data } = await apiClient.post<BatchActionResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/restore`,
      { reason: reason.trim() }
    );
    return data;
  },

  async listMessages(batchId: string): Promise<ImportMessageListResponse> {
    const { data } = await apiClient.get<ImportMessageListResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/messages`
    );
    return data;
  },

  async createMessage(
    batchId: string,
    payload: ImportMessageCreateRequest
  ): Promise<ImportMessageResponse> {
    const { data } = await apiClient.post<ImportMessageResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/messages`,
      payload
    );
    return data;
  },

  async uploadDocumentsZip(params: {
    batchId: string;
    file: File;
    onUploadProgress?: (pct: number) => void;
  }): Promise<ZipUploadQueuedResponse> {
    const formData = new FormData();
    formData.append("file", params.file);

    const { data } = await apiClient.post<ZipUploadQueuedResponse>(
      `${BASE}/${encodeURIComponent(params.batchId)}/documents-zip`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 300_000,
        onUploadProgress: params.onUploadProgress
          ? (event) => {
              if (event.total && event.total > 0) {
                params.onUploadProgress!(
                  Math.min(100, Math.round((event.loaded / event.total) * 100))
                );
              }
            }
          : undefined,
      }
    );
    return data;
  },

  async getZipReport(batchId: string): Promise<ZipReportResponse> {
    const { data } = await apiClient.get<ZipReportResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/documents-zip/report`
    );
    return data;
  },

  async getArtifactPreviewUrl(
    batchId: string,
    artifactId: string
  ): Promise<ArtifactPreviewResponse> {
    const { data } = await apiClient.get<ArtifactPreviewResponse>(
      `${BASE}/${encodeURIComponent(batchId)}/documents-zip/artifacts/${encodeURIComponent(artifactId)}/preview`
    );
    return data;
  },

  async listFolders(params?: {
    client_org_id?: string;
    status?: BulkFolderStatus;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<BulkCaseFolderListResponse> {
    const { data } = await apiClient.get<BulkCaseFolderListResponse>(
      `${BASE}/folders`,
      { params: cleanParams(params) }
    );
    return data;
  },

  async createFolder(
    payload: BulkCaseFolderCreateRequest
  ): Promise<BulkCaseFolderSummary> {
    const { data } = await apiClient.post<BulkCaseFolderSummary>(
      `${BASE}/folders`,
      payload
    );
    return data;
  },

  async getFolder(folderId: string): Promise<BulkCaseFolderDetailResponse> {
    const { data } = await apiClient.get<BulkCaseFolderDetailResponse>(
      `${BASE}/folders/${encodeURIComponent(folderId)}`
    );
    return data;
  },

  async assignFolder(
    folderId: string,
    payload: BulkCaseFolderAssignRequest
  ): Promise<BulkCaseFolderAssignResponse> {
    const { data } = await apiClient.patch<BulkCaseFolderAssignResponse>(
      `${BASE}/folders/${encodeURIComponent(folderId)}/assign`,
      payload
    );
    return data;
  },
};

export type { CaseImportBatchStatus };