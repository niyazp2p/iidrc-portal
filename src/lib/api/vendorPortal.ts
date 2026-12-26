import { apiClient } from "@/lib/api/client";
import type {
  CourierDispatchDetailResponse,
  CourierDispatchListResponse,
  CourierDispatchStatus,
} from "@/types/vendors";

export interface VendorDispatchListParams {
  status?: CourierDispatchStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface TrackingUpdateRequest {
  status: CourierDispatchStatus;
  awb_number?: string | null;
  location?: string | null;
  remarks?: string | null;
  ndr_reason_code?: string | null;
  attempt_count?: number | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  occurred_at?: string | null;
}

export interface NoticePdfDownloadResponse {
  dispatch_id: string;
  reference_number: string;
  original_filename: string;
  sha256_hash: string;
  signed_url: string;
  expires_in_seconds: number;
}

export interface PodUploadResponse {
  dispatch_id: string;
  reference_number: string;
  status: string;
  pod_vault_doc_id: string;
  doc_type: string;
  stage_no: number;
  sha256_hash: string;
  purge_due_at: string | null;
  message: string;
}

export interface BulkTrackingRowError {
  row_number: number;
  reference_number: string | null;
  error: string;
}

export interface BulkTrackingUploadResponse {
  total_rows: number;
  updated_count: number;
  failed_count: number;
  errors: BulkTrackingRowError[];
}

export interface PodUploadPayload {
  file: File;
  receiver_name: string;
  relationship?: string | null;
  receiver_mobile?: string | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  remarks?: string | null;
}

function cleanParams(params?: Record<string, unknown>) {
  if (!params) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  }
  return out;
}

export const vendorPortalApi = {
  async listDispatches(
    params?: VendorDispatchListParams
  ): Promise<CourierDispatchListResponse> {
    const { data } = await apiClient.get<CourierDispatchListResponse>(
      "/vendor/me/dispatches",
      { params: cleanParams(params as Record<string, unknown>) }
    );
    return data;
  },

  async getDispatch(dispatchId: string): Promise<CourierDispatchDetailResponse> {
    const { data } = await apiClient.get<CourierDispatchDetailResponse>(
      `/vendor/me/dispatches/${encodeURIComponent(dispatchId)}`
    );
    return data;
  },

  async downloadManifestCsv(status?: CourierDispatchStatus): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(
      "/vendor/me/dispatches/manifest.csv",
      {
        params: status ? { status } : undefined,
        responseType: "blob",
      }
    );
    return data;
  },

  async getNoticePdfDownload(
    dispatchId: string
  ): Promise<NoticePdfDownloadResponse> {
    const { data } = await apiClient.get<NoticePdfDownloadResponse>(
      `/vendor/me/dispatches/${encodeURIComponent(dispatchId)}/notice-pdf`
    );
    return data;
  },

  async updateTracking(
    dispatchId: string,
    payload: TrackingUpdateRequest
  ): Promise<CourierDispatchDetailResponse> {
    const { data } = await apiClient.patch<CourierDispatchDetailResponse>(
      `/vendor/me/dispatches/${encodeURIComponent(dispatchId)}/tracking`,
      payload
    );
    return data;
  },

  async uploadPod(
    dispatchId: string,
    payload: PodUploadPayload
  ): Promise<PodUploadResponse> {
    const form = new FormData();
    form.append("file", payload.file);
    form.append("receiver_name", payload.receiver_name);
    if (payload.relationship?.trim()) {
      form.append("relationship", payload.relationship.trim());
    }
    if (payload.receiver_mobile?.trim()) {
      form.append("receiver_mobile", payload.receiver_mobile.trim());
    }
    if (payload.gps_lat != null) form.append("gps_lat", String(payload.gps_lat));
    if (payload.gps_lng != null) form.append("gps_lng", String(payload.gps_lng));
    if (payload.remarks?.trim()) form.append("remarks", payload.remarks.trim());

    const { data } = await apiClient.post<PodUploadResponse>(
      `/vendor/me/dispatches/${encodeURIComponent(dispatchId)}/pod`,
      form,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return data;
  },

  async uploadBulkTrackingCsv(file: File): Promise<BulkTrackingUploadResponse> {
    const form = new FormData();
    form.append("file", file);
    const { data } = await apiClient.post<BulkTrackingUploadResponse>(
      "/vendor/me/dispatches/bulk-tracking",
      form,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return data;
  },
};