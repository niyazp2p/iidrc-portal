import type {
  BatchVaultVerifyResponse,
  DocumentPreviewResponse,
  DocumentVerifyResponse,
  DocumentVisibility,
  VaultDeleteResponse,
  VaultDocumentResponse,
  VaultOverviewResponse,
} from "@/types/vault";
import { apiClient } from "./client";

export interface VaultUploadParams {
  file: File;
  stageNo: number;
  docType: string;
  visibility: DocumentVisibility;
  onUploadProgress?: (percent: number) => void;
}

function buildVaultFormData(params: VaultUploadParams): FormData {
  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("stage_no", String(params.stageNo));
  formData.append("doc_type", params.docType.trim().toUpperCase());
  formData.append("visibility", params.visibility);
  return formData;
}

function multipartConfig(onUploadProgress?: (percent: number) => void) {
  return {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 90_000,
    onUploadProgress: onUploadProgress
      ? (event: { loaded: number; total?: number }) => {
          if (event.total && event.total > 0) {
            onUploadProgress(
              Math.min(100, Math.round((event.loaded / event.total) * 100))
            );
          }
        }
      : undefined,
  };
}

export const vaultApi = {
  async listVault(caseId: string): Promise<VaultOverviewResponse> {
    const { data } = await apiClient.get<VaultOverviewResponse>(
      `/cases/${encodeURIComponent(caseId)}/vault`
    );
    return data;
  },

  async uploadDocument(
    caseId: string,
    params: VaultUploadParams
  ): Promise<VaultDocumentResponse> {
    const { data } = await apiClient.post<VaultDocumentResponse>(
      `/cases/${encodeURIComponent(caseId)}/vault/documents`,
      buildVaultFormData(params),
      multipartConfig(params.onUploadProgress)
    );
    return data;
  },

  async uploadAddendum(
    parentDocId: string,
    params: VaultUploadParams
  ): Promise<VaultDocumentResponse> {
    const { data } = await apiClient.post<VaultDocumentResponse>(
      `/vault/documents/${encodeURIComponent(parentDocId)}/addendum`,
      buildVaultFormData(params),
      multipartConfig(params.onUploadProgress)
    );
    return data;
  },

  async previewDocument(docId: string): Promise<DocumentPreviewResponse> {
    const { data } = await apiClient.get<DocumentPreviewResponse>(
      `/vault/documents/${encodeURIComponent(docId)}/preview`
    );
    return data;
  },

  async deleteDocument(docId: string): Promise<VaultDeleteResponse> {
    const { data } = await apiClient.delete<VaultDeleteResponse>(
      `/vault/documents/${encodeURIComponent(docId)}`
    );
    return data;
  },

  async verifyDocument(docId: string): Promise<DocumentVerifyResponse> {
    const { data } = await apiClient.post<DocumentVerifyResponse>(
      `/vault/documents/${encodeURIComponent(docId)}/verify`
    );
    return data;
  },

  async verifyAll(caseId: string): Promise<BatchVaultVerifyResponse> {
    const { data } = await apiClient.post<BatchVaultVerifyResponse>(
      `/cases/${encodeURIComponent(caseId)}/vault/verify-all`
    );
    return data;
  },
};