import { z } from "zod";
import { OTP_LENGTH } from "./constants";

export const BCRYPT_MAX_BYTES = 72;

const PHONE_PATTERN = /^[+\d][\d\s\-()]{6,31}$/;

export function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export interface PasswordRule {
  id: string;
  label: string;
  test: (value: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: "length",
    label: "At least 10 characters",
    test: (v) => v.length >= 10,
  },
  {
    id: "upper",
    label: "One uppercase letter (A–Z)",
    test: (v) => /[A-Z]/.test(v),
  },
  {
    id: "lower",
    label: "One lowercase letter (a–z)",
    test: (v) => /[a-z]/.test(v),
  },
  {
    id: "digit",
    label: "One number (0–9)",
    test: (v) => /\d/.test(v),
  },
  {
    id: "special",
    label: "One special character (!@#$...)",
    test: (v) => /[^A-Za-z0-9]/.test(v),
  },
  {
    id: "bytes",
    label: "Within 72-byte limit",
    test: (v) => getUtf8ByteLength(v) <= BCRYPT_MAX_BYTES,
  },
];

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters long.")
  .refine(
    (val) => getUtf8ByteLength(val) <= BCRYPT_MAX_BYTES,
    `Password must not exceed ${BCRYPT_MAX_BYTES} bytes.`
  )
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/\d/, "Password must contain at least one digit.")
  .regex(
    /[^A-Za-z0-9]/,
    "Password must contain at least one special character."
  );

export const identifierSchema = z
  .string()
  .trim()
  .min(3, "Enter your email address or staff ID.")
  .max(255, "Entry is too long.");

export const optionalPhoneSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .refine(
    (val) => !val || PHONE_PATTERN.test(val),
    "Enter a valid phone number (e.g., +91 98765 43210)."
  );

export const otpSchema = z
  .string()
  .trim()
  .regex(
    new RegExp(`^\\d{${OTP_LENGTH}}$`),
    `Enter the ${OTP_LENGTH}-digit verification code.`
  );

export const loanIdSchema = z
  .string()
  .trim()
  .min(2, "Enter a valid Loan ID.")
  .max(100, "Loan ID is too long.")
  .transform((val) => val.toUpperCase());

export const loginSchema = z.object({
  email: identifierSchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const registerSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(160, "Full name is too long."),
    email: z.string().trim().email("Enter a valid work email address."),
    phone: optionalPhoneSchema,
    password: passwordSchema,
    confirm_password: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

export const borrowerOtpRequestSchema = z.object({
  loan_id: loanIdSchema,
});

export const borrowerOtpVerifySchema = z.object({
  loan_id: loanIdSchema,
  otp: otpSchema,
});

export const forgotPasswordSchema = z.object({
  email: identifierSchema,
  reason: z.string().trim().max(1000, "Reason is too long.").optional(),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, "Reset link token is invalid.").max(512),
    new_password: passwordSchema,
    confirm_password: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

export const changePasswordSchema = z
  .object({
    current_password: z
      .string()
      .min(1, "Enter your current password.")
      .max(128),
    new_password: passwordSchema,
    confirm_password: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.new_password !== data.current_password, {
    path: ["new_password"],
    message: "New password must be different from your current password.",
  })
  .refine((data) => data.new_password === data.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });