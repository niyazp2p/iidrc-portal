import type {
  ArbitratorCreateRequest,
  ArbitratorCreateResponse,
  ArbitratorDetailResponse,
  ArbitratorListParams,
  ArbitratorListResponse,
  ArbitratorUpdateRequest,
  ClaimantOrgUserAttachRequest,
  ClaimantOrgUserAttachResponse,
  ClaimantOrgUserUpdateRequest,
  ClaimantOrgUserUpdateResponse,
  ClientOrgCreateRequest,
  ClientOrgDetailResponse,
  ClientOrgListParams,
  ClientOrgListResponse,
  ClientOrgUpdateRequest,
  ClientSelfOrgResponse,
  ClientTeamListResponse,
  RespondentListParams,
  RespondentListResponse,
} from "@/types/platformUsers";
import { apiClient } from "./client";

const BASE = "/admin/platform-users";
const CLIENT_ME_BASE = "/client/me";

function cleanQueryParams<T extends object>(
  params?: T
): Record<string, unknown> {
  if (!params) return {};
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

function normalizeAttachPayload(
  payload: ClaimantOrgUserAttachRequest
): Record<string, unknown> {
  if (payload.existing_user_id) {
    return { existing_user_id: payload.existing_user_id.trim() };
  }
  const body: Record<string, unknown> = {
    email: payload.email?.trim().toLowerCase(),
    full_name: payload.full_name?.trim(),
  };
  if (payload.phone && payload.phone.trim()) {
    body.phone = payload.phone.trim();
  }
  if (payload.password && payload.password.trim()) {
    body.password = payload.password;
  }
  if (payload.client_org_role) {
    body.client_org_role = payload.client_org_role;
  }
  return body;
}

function normalizeArbitratorCreatePayload(
  payload: ArbitratorCreateRequest
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    email: payload.email.trim().toLowerCase(),
    full_name: payload.full_name.trim(),
  };
  if (payload.phone && payload.phone.trim()) body.phone = payload.phone.trim();
  if (payload.password && payload.password.trim()) body.password = payload.password;
  if (payload.expertise_tags) body.expertise_tags = payload.expertise_tags;
  if (payload.qualification !== undefined) body.qualification = payload.qualification;
  if (payload.bar_council_no !== undefined) body.bar_council_no = payload.bar_council_no;
  if (payload.years_experience !== undefined) body.years_experience = payload.years_experience;
  if (payload.city !== undefined) body.city = payload.city;
  if (payload.state !== undefined) body.state = payload.state;
  if (payload.languages) body.languages = payload.languages;
  if (payload.bio !== undefined) body.bio = payload.bio;
  if (payload.empanelment_status) body.empanelment_status = payload.empanelment_status;
  if (payload.max_active_cases !== undefined) body.max_active_cases = payload.max_active_cases;
  return body;
}

export const platformUsersApi = {
  // Claimant Organizations
  async createClaimantOrg(
    payload: ClientOrgCreateRequest
  ): Promise<ClientOrgDetailResponse> {
    const { data } = await apiClient.post<ClientOrgDetailResponse>(
      `${BASE}/claimant-orgs`,
      payload
    );
    return data;
  },

  async listClaimantOrgs(
    params?: ClientOrgListParams
  ): Promise<ClientOrgListResponse> {
    const { data } = await apiClient.get<ClientOrgListResponse>(
      `${BASE}/claimant-orgs`,
      { params: cleanQueryParams(params) }
    );
    return data;
  },

  async getClaimantOrg(orgId: string): Promise<ClientOrgDetailResponse> {
    const { data } = await apiClient.get<ClientOrgDetailResponse>(
      `${BASE}/claimant-orgs/${encodeURIComponent(orgId)}`
    );
    return data;
  },

  async updateClaimantOrg(
    orgId: string,
    payload: ClientOrgUpdateRequest
  ): Promise<ClientOrgDetailResponse> {
    const { data } = await apiClient.patch<ClientOrgDetailResponse>(
      `${BASE}/claimant-orgs/${encodeURIComponent(orgId)}`,
      payload
    );
    return data;
  },

  async attachOrProvisionClaimantUser(
    orgId: string,
    payload: ClaimantOrgUserAttachRequest
  ): Promise<ClaimantOrgUserAttachResponse> {
    const { data } = await apiClient.post<ClaimantOrgUserAttachResponse>(
      `${BASE}/claimant-orgs/${encodeURIComponent(orgId)}/users`,
      normalizeAttachPayload(payload)
    );
    return data;
  },

  async updateClaimantOrgUser(
    orgId: string,
    userId: string,
    payload: ClaimantOrgUserUpdateRequest
  ): Promise<ClaimantOrgUserUpdateResponse> {
    const { data } = await apiClient.patch<ClaimantOrgUserUpdateResponse>(
      `${BASE}/claimant-orgs/${encodeURIComponent(orgId)}/users/${encodeURIComponent(userId)}`,
      payload
    );
    return data;
  },

  // Arbitrators
  async createArbitrator(
    payload: ArbitratorCreateRequest
  ): Promise<ArbitratorCreateResponse> {
    const { data } = await apiClient.post<ArbitratorCreateResponse>(
      `${BASE}/arbitrators`,
      normalizeArbitratorCreatePayload(payload)
    );
    return data;
  },

  async listArbitrators(
    params?: ArbitratorListParams
  ): Promise<ArbitratorListResponse> {
    const { data } = await apiClient.get<ArbitratorListResponse>(
      `${BASE}/arbitrators`,
      { params: cleanQueryParams(params) }
    );
    return data;
  },

  async getArbitrator(userId: string): Promise<ArbitratorDetailResponse> {
    const { data } = await apiClient.get<ArbitratorDetailResponse>(
      `${BASE}/arbitrators/${encodeURIComponent(userId)}`
    );
    return data;
  },

  async updateArbitrator(
    userId: string,
    payload: ArbitratorUpdateRequest
  ): Promise<ArbitratorDetailResponse> {
    const { data } = await apiClient.patch<ArbitratorDetailResponse>(
      `${BASE}/arbitrators/${encodeURIComponent(userId)}`,
      payload
    );
    return data;
  },

  // Respondents (Read-Only Borrower Directory)
  async listRespondents(
    params?: RespondentListParams
  ): Promise<RespondentListResponse> {
    const { data } = await apiClient.get<RespondentListResponse>(
      `${BASE}/respondents`,
      { params: cleanQueryParams(params) }
    );
    return data;
  },

  // Client Self-Service Portal
  async getClientSelfOrg(): Promise<ClientSelfOrgResponse> {
    const { data } = await apiClient.get<ClientSelfOrgResponse>(
      `${CLIENT_ME_BASE}/org`
    );
    return data;
  },

  async listClientSelfTeam(): Promise<ClientTeamListResponse> {
    const { data } = await apiClient.get<ClientTeamListResponse>(
      `${CLIENT_ME_BASE}/team`
    );
    return data;
  },
};