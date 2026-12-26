import { apiClient } from "@/lib/api/client";
import type {
  CourierDispatchDetailResponse,
  NoticeCreateRequest,
  NoticeResponse,
  VendorCreateRequest,
  VendorDetailResponse,
  VendorDocumentDownloadResponse,
  VendorDocumentItem,
  VendorDocumentType,
  VendorListParams,
  VendorListResponse,
  VendorStatusUpdateRequest,
  VendorStatusUpdateResponse,
  VendorUpdateRequest,
  VendorUserCreateRequest,
  VendorUserCreateResponse,
} from "@/types/vendors";

function cleanParams(params?: Record<string, unknown>) {
  if (!params) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  }
  return out;
}

export const vendorsApi = {
  async list(params?: VendorListParams): Promise<VendorListResponse> {
    const { data } = await apiClient.get<VendorListResponse>("/admin/vendors", {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },

  async get(vendorId: string): Promise<VendorDetailResponse> {
    const { data } = await apiClient.get<VendorDetailResponse>(
      `/admin/vendors/${encodeURIComponent(vendorId)}`
    );
    return data;
  },

  async create(payload: VendorCreateRequest): Promise<VendorDetailResponse> {
    const { data } = await apiClient.post<VendorDetailResponse>(
      "/admin/vendors",
      payload
    );
    return data;
  },

  async update(
    vendorId: string,
    payload: VendorUpdateRequest
  ): Promise<VendorDetailResponse> {
    const { data } = await apiClient.patch<VendorDetailResponse>(
      `/admin/vendors/${encodeURIComponent(vendorId)}`,
      payload
    );
    return data;
  },

  async updateStatus(
    vendorId: string,
    payload: VendorStatusUpdateRequest
  ): Promise<VendorStatusUpdateResponse> {
    const { data } = await apiClient.patch<VendorStatusUpdateResponse>(
      `/admin/vendors/${encodeURIComponent(vendorId)}/status`,
      payload
    );
    return data;
  },

  async uploadDocument(
    vendorId: string,
    docType: VendorDocumentType,
    file: File
  ): Promise<VendorDocumentItem> {
    const form = new FormData();
    form.append("doc_type", docType);
    form.append("file", file);
    const { data } = await apiClient.post<VendorDocumentItem>(
      `/admin/vendors/${encodeURIComponent(vendorId)}/documents`,
      form,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return data;
  },

  async getDocumentDownload(
    vendorId: string,
    docId: string
  ): Promise<VendorDocumentDownloadResponse> {
    const { data } = await apiClient.get<VendorDocumentDownloadResponse>(
      `/admin/vendors/${encodeURIComponent(vendorId)}/documents/${encodeURIComponent(docId)}/download`
    );
    return data;
  },

  async verifyDocument(
    vendorId: string,
    docId: string
  ): Promise<VendorDocumentItem> {
    const { data } = await apiClient.patch<VendorDocumentItem>(
      `/admin/vendors/${encodeURIComponent(vendorId)}/documents/${encodeURIComponent(docId)}/verify`
    );
    return data;
  },

  async provisionUser(
    vendorId: string,
    payload: VendorUserCreateRequest
  ): Promise<VendorUserCreateResponse> {
    const { data } = await apiClient.post<VendorUserCreateResponse>(
      `/admin/vendors/${encodeURIComponent(vendorId)}/users`,
      payload
    );
    return data;
  },

  async listCaseDispatches(
    caseId: string
  ): Promise<CourierDispatchDetailResponse[]> {
    const { data } = await apiClient.get<CourierDispatchDetailResponse[]>(
      `/cases/${encodeURIComponent(caseId)}/courier-dispatches`
    );
    return data;
  },

  async downloadTrackingLogCsv(dispatchId: string): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(
      `/courier-dispatches/${encodeURIComponent(dispatchId)}/tracking-log`,
      { responseType: "blob" }
    );
    return data;
  },

  async listCaseNotices(caseId: string): Promise<NoticeResponse[]> {
    const { data } = await apiClient.get<NoticeResponse[]>(
      `/cases/${encodeURIComponent(caseId)}/notices`
    );
    return data;
  },

  async sendCaseNotice(
    caseId: string,
    payload: NoticeCreateRequest
  ): Promise<NoticeResponse> {
    const { data } = await apiClient.post<NoticeResponse>(
      `/cases/${encodeURIComponent(caseId)}/notices`,
      payload
    );
    return data;
  },
};