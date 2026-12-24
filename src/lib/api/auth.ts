import { getDeviceLabel } from "@/lib/device";
import { useAuthStore } from "@/stores/authStore";
import type {
  BorrowerOtpRequest,
  BorrowerOtpRequestResponse,
  BorrowerOtpVerifyRequest,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  LoginRequest,
  MeResponse,
  MessageResponse,
  PasswordResetApproveRequest,
  PasswordResetDecisionResponse,
  PasswordResetListParams,
  PasswordResetRejectRequest,
  PasswordResetRequestListResponse,
  RefreshTokenRequest,
  RegisterRequest,
  RegisterResponse,
  ResetPasswordRequest,
  TokenResponse,
} from "@/types/auth";
import type { UserProfile } from "@/types/rbac";
import { apiClient, refreshClient } from "./client";

function toUserProfile(me: MeResponse): UserProfile {
  return {
    id: me.id,
    email: me.email,
    full_name: me.full_name,
    staff_code: me.staff_code,
    scope: me.scope,
    status: me.status,
    roles: me.roles,
    permissions: me.permissions,
    delegated_permissions: me.delegated_permissions,
    effective_permissions: me.effective_permissions,
    must_change_password: me.must_change_password,
    claimant_org_id: me.claimant_org_id,
    loan_id: me.loan_id,
  };
}

export const authApi = {
  async register(payload: RegisterRequest): Promise<RegisterResponse> {
    const { data } = await apiClient.post<RegisterResponse>(
      "/auth/register",
      payload
    );
    return data;
  },

  async login(payload: LoginRequest): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>("/auth/login", {
      ...payload,
      device_label: payload.device_label ?? getDeviceLabel(),
    });
    return data;
  },

  async refresh(payload: RefreshTokenRequest): Promise<TokenResponse> {
    const { data } = await refreshClient.post<TokenResponse>("/auth/refresh", {
      ...payload,
      device_label: payload.device_label ?? getDeviceLabel(),
    });
    return data;
  },

  async getMe(): Promise<MeResponse> {
    const { data } = await apiClient.get<MeResponse>("/auth/me");
    return data;
  },

  async changePassword(payload: ChangePasswordRequest): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>(
      "/auth/change-password",
      {
        ...payload,
        device_label: payload.device_label ?? getDeviceLabel(),
      }
    );
    return data;
  },

  async logout(refreshToken?: string | null): Promise<MessageResponse> {
    try {
      const { data } = await apiClient.post<MessageResponse>("/auth/logout", {
        refresh_token: refreshToken ?? null,
      });
      return data;
    } finally {
      useAuthStore.getState().clearSession();
    }
  },

  async logoutAll(): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>("/auth/logout-all");
    useAuthStore.getState().clearSession();
    return data;
  },

  async requestBorrowerOtp(
    payload: BorrowerOtpRequest
  ): Promise<BorrowerOtpRequestResponse> {
    const { data } = await apiClient.post<BorrowerOtpRequestResponse>(
      "/auth/borrower/request-otp",
      payload
    );
    return data;
  },

  async verifyBorrowerOtp(
    payload: BorrowerOtpVerifyRequest
  ): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>(
      "/auth/borrower/verify-otp",
      {
        ...payload,
        device_label: payload.device_label ?? getDeviceLabel(),
      }
    );
    return data;
  },

  async forgotPassword(
    payload: ForgotPasswordRequest
  ): Promise<ForgotPasswordResponse> {
    const { data } = await apiClient.post<ForgotPasswordResponse>(
      "/auth/forgot-password",
      payload
    );
    return data;
  },

  async resetPassword(payload: ResetPasswordRequest): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>(
      "/auth/reset-password",
      payload
    );
    return data;
  },

  // Admin Password Reset Approval Queue
  async listPasswordResetRequests(
    params?: PasswordResetListParams
  ): Promise<PasswordResetRequestListResponse> {
    const { data } = await apiClient.get<PasswordResetRequestListResponse>(
      "/admin/password-reset-requests",
      { params }
    );
    return data;
  },

  async approvePasswordResetRequest(
    requestId: string,
    payload?: PasswordResetApproveRequest
  ): Promise<PasswordResetDecisionResponse> {
    const { data } = await apiClient.post<PasswordResetDecisionResponse>(
      `/admin/password-reset-requests/${requestId}/approve`,
      payload ?? {}
    );
    return data;
  },

  async rejectPasswordResetRequest(
    requestId: string,
    payload: PasswordResetRejectRequest
  ): Promise<PasswordResetDecisionResponse> {
    const { data } = await apiClient.post<PasswordResetDecisionResponse>(
      `/admin/password-reset-requests/${requestId}/reject`,
      payload
    );
    return data;
  },
};

/**
 * Stores rotated tokens and immediately hydrates full RBAC permissions from GET /auth/me.
 */
export async function establishSessionFromTokens(
  tokens: TokenResponse
): Promise<UserProfile> {
  const store = useAuthStore.getState();
  store.setTokens(tokens.access_token, tokens.refresh_token);
  const me = await authApi.getMe();
  const profile = toUserProfile(me);
  store.setUser(profile);
  return profile;
}