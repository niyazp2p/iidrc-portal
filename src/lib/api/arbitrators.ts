import type {
  ArbitratorAssignmentResponse,
  ArbitratorInviteRequest,
  ArbitratorRespondRequest,
  NeutralityDeclarationResponse,
} from "@/types/arbitrators";
import { apiClient } from "./client";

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
};