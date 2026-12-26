import axios from "axios";

export type ApiErrorCode =
  // Core exceptions
  | "BAD_REQUEST"
  | "AUTH_REQUIRED"
  | "TOKEN_EXPIRED"
  | "TOKEN_REVOKED"
  | "INVALID_TOKEN"
  | "INVALID_TOKEN_TYPE"
  | "USER_NOT_FOUND"
  | "ACCOUNT_INACTIVE"
  | "AUTH_NOT_CONFIGURED"
  | "FORBIDDEN"
  | "CASE_ACCESS_DENIED"
  | "SECTION_12_DECLARATION_REQUIRED"
  | "VAULT_READ_ONLY"
  | "VAULT_LOCKED"
  | "GATEKEEPER_DOC_MISSING"
  | "DOCUMENT_ALREADY_VIEWED"
  | "PAYMENT_LOCK_ACTIVE"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "REQUEST_VALIDATION_ERROR"
  | "RATE_LIMIT_EXCEEDED"
  | "STORAGE_ERROR"
  | "EXTERNAL_SERVICE_ERROR"
  | "INTERNAL_SERVER_ERROR"
  // Auth & recovery domain codes
  | "PASSWORD_TOO_LONG"
  | "WEAK_PASSWORD"
  | "EMAIL_EXISTS"
  | "ROLE_NOT_SEEDED"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_LOCKED"
  | "INVALID_REFRESH_TOKEN"
  | "INVALID_CURRENT_PASSWORD"
  | "PASSWORD_UNCHANGED"
  | "INVALID_OTP"
  | "INVALID_RESET_TOKEN"
  | "RESET_TOKEN_EXPIRED"
  | "RESET_REQUEST_NOT_FOUND"
  | "RESET_REQUEST_ALREADY_PROCESSED"
  | "SELF_REVIEW_FORBIDDEN"
  | "INSUFFICIENT_PRIVILEGE"
  // Cases domain codes
  | "MISSING_CLAIMANT"
  | "MISSING_RESPONDENT"
  | "CASE_NOT_FOUND"
  | "ORG_NOT_FOUND"
  | "ORG_INACTIVE"
  | "LOAN_ID_EXISTS"
  | "CASE_ARCHIVED"
  | "CASE_NOT_EDITABLE"
  | "CASE_IMMUTABLE_FIELDS"
  | "INVALID_STATUS_TRANSITION"
  | "INVALID_CASE_MANAGER"
  | "ASSIGNMENT_CONFLICT"
  | "ASSIGNMENT_UNCHANGED"
  | "ASSIGNMENT_NOT_FOUND"
  | "CASE_DELETE_BLOCKED"
  // Case Managers domain codes
  | "CASE_MANAGER_NOT_FOUND"
  | "USER_CONFLICT"
  // Platform Users domain codes
  | "ORG_CODE_EXISTS"
  | "ORG_GSTIN_EXISTS"
  | "ORG_CONFLICT"
  | "INVALID_USER_ROLE"
  | "USER_ALREADY_LINKED"
  | "ARBITRATOR_NOT_FOUND"
  // Case Imports domain codes
  | "BATCH_NOT_FOUND"
  | "BATCH_ARCHIVED"
  | "ROW_NOT_FOUND"
  | "ROW_IMPORTED"
  | "INVALID_BATCH_STATE"
  | "BATCH_HAS_ERRORS"
  // Client transport
  | "NETWORK_ERROR"
  | (string & {});

export interface ValidationFieldError {
  field: string;
  message: string;
  type?: string;
}

interface BackendErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    request_id?: string;
  };
  detail?: string;
}

function tryUnwrapPythonDetailDict(
  rawMessage: string
): { code?: string; message?: string } | null {
  const trimmed = rawMessage.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return null;

  const codeMatch = trimmed.match(/['"]code['"]\s*:\s*['"]([^'"]+)['"]/);
  const msgMatch =
    trimmed.match(/['"]message['"]\s*:\s*"([^"]+)"/) ??
    trimmed.match(/['"]message['"]\s*:\s*'([^']+)'/);

  if (!codeMatch && !msgMatch) return null;
  return {
    code: codeMatch?.[1],
    message: msgMatch?.[1],
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: unknown;
  readonly requestId: string | null;

  constructor(params: {
    status: number;
    code: ApiErrorCode;
    message: string;
    details?: unknown;
    requestId?: string | null;
  }) {
    super(params.message);
    this.name = "ApiError";
    this.status = params.status;
    this.code = params.code;
    this.details = params.details ?? null;
    this.requestId = params.requestId ?? null;
  }

  get retryAfterSeconds(): number | null {
    if (
      this.details &&
      typeof this.details === "object" &&
      "retry_after_seconds" in this.details
    ) {
      const val = (this.details as { retry_after_seconds?: unknown })
        .retry_after_seconds;
      return typeof val === "number" ? val : null;
    }
    return null;
  }

  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    const map: Record<string, string> = {};
    for (const item of this.details as ValidationFieldError[]) {
      if (item?.field && item?.message && !map[item.field]) {
        map[item.field] = item.message;
      }
    }
    return map;
  }

  get isRateLimited(): boolean {
    return this.status === 429 || this.code === "RATE_LIMIT_EXCEEDED";
  }

  get isAccountLocked(): boolean {
    return this.code === "ACCOUNT_LOCKED";
  }

  get isTokenExpired(): boolean {
    return this.code === "TOKEN_EXPIRED";
  }

  get isTokenRevoked(): boolean {
    return this.code === "TOKEN_REVOKED";
  }

  get isNeutralityGate(): boolean {
    return (
      this.code === "SECTION_12_DECLARATION_REQUIRED" ||
      this.message.includes("SECTION_12_DECLARATION_REQUIRED")
    );
  }

  get isGatekeeperDocMissing(): boolean {
    return (
      this.code === "GATEKEEPER_DOC_MISSING" ||
      this.message.includes("GATEKEEPER_DOC_MISSING")
    );
  }

  get isVaultLocked(): boolean {
    return (
      this.code === "VAULT_LOCKED" ||
      this.code === "VAULT_READ_ONLY" ||
      this.message.includes("VAULT_LOCKED")
    );
  }

  get isPaymentLocked(): boolean {
    return this.status === 402 || this.code === "PAYMENT_LOCK_ACTIVE";
  }
}

export function parseApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;

  if (axios.isAxiosError<BackendErrorEnvelope>(err)) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;
    const headerReqId =
      (err.response?.headers?.["x-request-id"] as string | undefined) ?? null;

    if (!err.response) {
      return new ApiError({
        status: 0,
        code: "NETWORK_ERROR",
        message:
          "Unable to reach the server. Check your connection and try again.",
        requestId: null,
      });
    }

    if (data?.error) {
      const rawMsg = data.error.message ?? "Something went wrong.";
      const unwrapped = tryUnwrapPythonDetailDict(rawMsg);
      return new ApiError({
        status,
        code:
          ((unwrapped?.code ?? data.error.code) as ApiErrorCode) ??
          `HTTP_${status}`,
        message: unwrapped?.message ?? rawMsg,
        details: data.error.details,
        requestId: data.error.request_id ?? headerReqId,
      });
    }

    const rawDetail = data?.detail ?? err.message ?? "Request failed.";
    const unwrapped = tryUnwrapPythonDetailDict(rawDetail);
    return new ApiError({
      status,
      code: (unwrapped?.code as ApiErrorCode) ?? `HTTP_${status}`,
      message: unwrapped?.message ?? rawDetail,
      requestId: headerReqId,
    });
  }

  return new ApiError({
    status: 0,
    code: "INTERNAL_SERVER_ERROR",
    message:
      err instanceof Error ? err.message : "An unexpected error occurred.",
  });
}