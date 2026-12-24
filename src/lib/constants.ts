export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  "https://iidrc-backend-59nc.onrender.com/api/v1";

export const APP_NAME =
  process.env.NEXT_PUBLIC_APP_NAME ?? "IIDRC ODR Platform";

export const IST_TIMEZONE = "Asia/Kolkata";

export const OTP_LENGTH = 6;
export const OTP_MAX_ATTEMPTS = 5;

export const MAX_UPLOAD_SIZE_MB = 200;
export const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024;

export const ALLOWED_DOC_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".jpg",
  ".jpeg",
  ".png",
  ".xlsx",
  ".csv",
  ".zip",
] as const;

export const ALLOWED_DOC_ACCEPT = ALLOWED_DOC_EXTENSIONS.join(",");

export const STORAGE_KEYS = {
  ACCESS_TOKEN: "iidrc_access_token",
  REFRESH_TOKEN: "iidrc_refresh_token",
} as const;

export const ID_PREFIXES = {
  SUPER_ADMIN: "IIDRC-SA",
  ADMIN: "IIDRC-AD",
  CASE_MANAGER: "IIDRC-CM",
  ARBITRATOR: "IIDRC-ARB",
  CLAIMANT: "IIDRC-CL",
  CASE: "IIDRC",
  LEAD: "LD",
  INVOICE: "INV",
  BATCH: "IMP",
} as const;