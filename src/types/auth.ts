import type { PermissionCode, RoleCode, RoleScope, UserStatus } from "./rbac";

export type PasswordResetType = "ADMIN_APPROVAL" | "SELF_SERVICE";

export type PasswordResetStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CONSUMED"
  | "EXPIRED";

export interface MessageResponse {
  message: string;
}

export interface AuthUserSummary {
  id: string;
  email: string | null;
  full_name: string;
  staff_code: string | null;
  scope: RoleScope;
  status: UserStatus;
  roles: RoleCode[];
  must_change_password: boolean;
  claimant_org_id: string | null;
  loan_id: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  refresh_expires_in: number;
  must_change_password: boolean;
  user: AuthUserSummary;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  phone?: string | null;
}

export interface RegisterResponse {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  scope: RoleScope;
  status: UserStatus;
  roles: RoleCode[];
  created_at: string;
  message: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  device_label?: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
  device_label?: string;
}

export interface LogoutRequest {
  refresh_token?: string | null;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
  device_label?: string;
}

export interface MeResponse {
  id: string;
  email: string | null;
  full_name: string;
  staff_code: string | null;
  scope: RoleScope;
  status: UserStatus;
  must_change_password: boolean;
  claimant_org_id: string | null;
  client_org_role?: string | null;
  client_org_is_active?: boolean;
  client_org_name?: string | null;
  client_org_code?: string | null;
  loan_id: string | null;
  roles: RoleCode[];
  permissions: PermissionCode[];
  delegated_permissions: PermissionCode[];
  effective_permissions: PermissionCode[];
}

export interface BorrowerOtpRequest {
  loan_id: string;
}

export interface BorrowerOtpRequestResponse {
  message: string;
  expires_in_seconds: number;
  debug_otp?: string;
}

export interface BorrowerOtpVerifyRequest {
  loan_id: string;
  otp: string;
  device_label?: string;
}

export interface ForgotPasswordRequest {
  email: string;
  reason?: string | null;
}

export interface ForgotPasswordResponse {
  message: string;
  debug_reset_token?: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}

export interface PasswordResetRequestItem {
  id: string;
  user_id: string;
  user_email: string | null;
  user_full_name: string;
  user_staff_code: string | null;
  request_type: PasswordResetType;
  status: PasswordResetStatus;
  reason: string | null;
  ip_address: string | null;
  user_agent: string | null;
  reviewed_by_id: string | null;
  reviewed_by_staff_code: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  expires_at: string | null;
  consumed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PasswordResetRequestListResponse {
  items: PasswordResetRequestItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface PasswordResetListParams {
  status?: PasswordResetStatus | "ALL";
  limit?: number;
  offset?: number;
}

export interface PasswordResetApproveRequest {
  review_note?: string | null;
}

export interface PasswordResetRejectRequest {
  review_note: string;
}

export interface PasswordResetDecisionResponse {
  id: string;
  user_id: string;
  user_staff_code: string | null;
  status: PasswordResetStatus;
  reviewed_at: string | null;
  review_note: string | null;
  message: string;
  email_queued?: boolean;
  debug_temporary_password?: string;
}