import axios from "axios";
import type {
  BulkNoticeBatchListParams,
  BulkNoticeBatchListResponse,
  BulkNoticeBatchResponse,
  BulkNoticeConfirmRequest,
  BulkNoticeConfirmResponse,
  BulkNoticeItemListParams,
  BulkNoticeItemListResponse,
  BulkNoticeItemPatchRequest,
  BulkNoticeItemPatchResponse,
  BulkNoticePreviewResponse,
  BulkNoticeUploadParams,
  StageCatalogItem,
} from "@/types/bulknotices";
import { extractFilenameFromDisposition } from "@/lib/bulkNotices";
import { apiClient } from "./client";
import { ApiError, type ApiErrorCode, parseApiError } from "./errors";

const BASE = "/bulk-notices";
const UPLOAD_TIMEOUT_MS = 120_000;

function cleanParams(
  params?: Record<string, unknown>
): Record<string, unknown> {
  if (!params) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

async function unwrapBlobError(err: unknown): Promise<ApiError> {
  if (
    axios.isAxiosError(err) &&
    err.response?.data instanceof Blob &&
    err.response.data.type.includes("json")
  ) {
    try {
      const text = await err.response.data.text();
      const parsed = JSON.parse(text) as {
        error?: {
          code?: string;
          message?: string;
          details?: unknown;
          request_id?: string;
        };
        detail?: string;
      };
      const status = err.response.status;
      if (parsed.error) {
        return new ApiError({
          status,
          code: (parsed.error.code as ApiErrorCode) ?? `HTTP_${status}`,
          message: parsed.error.message ?? "Failed to download report.",
          details: parsed.error.details,
          requestId: parsed.error.request_id ?? null,
        });
      }
      if (parsed.detail) {
        return new ApiError({
          status,
          code: `HTTP_${status}` as ApiErrorCode,
          message: parsed.detail,
        });
      }
    } catch {
      // Fall through to standard parser
    }
  }
  return parseApiError(err);
}

export const bulkNoticesApi = {
  async listStages(): Promise<StageCatalogItem[]> {
    const { data } = await apiClient.get<StageCatalogItem[]>(`${BASE}/stages`);
    return data;
  },

  async uploadMasterPdf(
    params: BulkNoticeUploadParams
  ): Promise<BulkNoticeBatchResponse> {
    const formData = new FormData();
    formData.append("file", params.file);
    formData.append("stage_no", String(params.stage_no));
    formData.append("split_mode", params.split_mode);

    if (params.doc_type && params.doc_type.trim()) {
      formData.append("doc_type", params.doc_type.trim().toUpperCase());
    }
    if (params.claimant_org_id && params.claimant_org_id.trim()) {
      formData.append("claimant_org_id", params.claimant_org_id.trim());
    }
    if (params.folder_id && params.folder_id.trim()) {
      formData.append("folder_id", params.folder_id.trim());
    }
    if (
      params.split_mode === "FIXED_ANCHOR_VERIFIED" &&
      params.pages_per_doc != null
    ) {
      formData.append("pages_per_doc", String(params.pages_per_doc));
    }
    if (params.id_regex && params.id_regex.trim()) {
      formData.append("id_regex", params.id_regex.trim());
    }

    const { data } = await apiClient.post<BulkNoticeBatchResponse>(
      `${BASE}/upload`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: UPLOAD_TIMEOUT_MS,
        onUploadProgress: (evt) => {
          if (!params.onUploadProgress || !evt.total) return;
          const pct = Math.min(
            100,
            Math.max(0, Math.round((evt.loaded / evt.total) * 100))
          );
          params.onUploadProgress(pct);
        },
      }
    );
    return data;
  },

  async listBatches(
    params?: BulkNoticeBatchListParams
  ): Promise<BulkNoticeBatchListResponse> {
    const { data } = await apiClient.get<BulkNoticeBatchListResponse>(BASE, {
      params: cleanParams(params as Record<string, unknown> | undefined),
    });
    return data;
  },

  async getBatch(batchId: string): Promise<BulkNoticeBatchResponse> {
    const { data } = await apiClient.get<BulkNoticeBatchResponse>(
      `${BASE}/${batchId}`
    );
    return data;
  },

  async listItems(
    batchId: string,
    params?: BulkNoticeItemListParams
  ): Promise<BulkNoticeItemListResponse> {
    const { data } = await apiClient.get<BulkNoticeItemListResponse>(
      `${BASE}/${batchId}/items`,
      { params: cleanParams(params as Record<string, unknown> | undefined) }
    );
    return data;
  },

  /**
   * Fetches an on-demand 300s signed URL for one PDF slice.
   * Never cache or persist the returned URL in global state or localStorage.
   */
  async getItemPreview(
    batchId: string,
    itemId: string
  ): Promise<BulkNoticePreviewResponse> {
    const { data } = await apiClient.get<BulkNoticePreviewResponse>(
      `${BASE}/${batchId}/items/${itemId}/preview`
    );
    return data;
  },

  async patchItem(
    batchId: string,
    itemId: string,
    payload: BulkNoticeItemPatchRequest
  ): Promise<BulkNoticeItemPatchResponse> {
    const { data } = await apiClient.patch<BulkNoticeItemPatchResponse>(
      `${BASE}/${batchId}/items/${itemId}`,
      payload
    );
    return data;
  },

  async downloadReportCsv(
    batchId: string,
    batchCode?: string
  ): Promise<{ blob: Blob; filename: string }> {
    const fallback = `bulk_notice_report_${batchCode || batchId}.csv`;
    try {
      const response = await apiClient.get<Blob>(`${BASE}/${batchId}/report`, {
        responseType: "blob",
        timeout: 60_000,
      });
      const filename = extractFilenameFromDisposition(
        response.headers?.["content-disposition"] as string | undefined,
        fallback
      );
      return { blob: response.data, filename };
    } catch (err) {
      throw await unwrapBlobError(err);
    }
  },

  async confirmBatch(
    batchId: string,
    payload: BulkNoticeConfirmRequest
  ): Promise<BulkNoticeConfirmResponse> {
    const { data } = await apiClient.post<BulkNoticeConfirmResponse>(
      `${BASE}/${batchId}/confirm`,
      payload
    );
    return data;
  },
};