"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, RotateCw } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { GuestGuard } from "@/components/auth/GuestGuard";
import { AuthShell } from "@/components/layout/AuthShell";
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  OtpInput,
  type ButtonStatus,
} from "@/components/ui";
import { authApi, establishSessionFromTokens } from "@/lib/api/auth";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { OTP_LENGTH, OTP_MAX_ATTEMPTS } from "@/lib/constants";
import { EASE_SLEEK } from "@/lib/motion";
import { borrowerOtpRequestSchema } from "@/lib/validators";
import { useAuthStore } from "@/stores/authStore";

type LoanIdFormValues = z.infer<typeof borrowerOtpRequestSchema>;
type Step = "loan" | "otp";

const RESEND_COOLDOWN_SECONDS = 45;

function formatTimer(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function BorrowerLoginPage() {
  const router = useRouter();
  const verifyingRef = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [step, setStep] = useState<Step>("loan");
  const [activeLoanId, setActiveLoanId] = useState("");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [debugOtp, setDebugOtp] = useState<string | null>(null);

  const [expiresIn, setExpiresIn] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const [rateCooldown, setRateCooldown] = useState(0);
  const [formError, setFormError] = useState<ApiError | null>(null);

  const [sendStatus, setSendStatus] = useState<ButtonStatus>("idle");
  const [verifyStatus, setVerifyStatus] = useState<ButtonStatus>("idle");
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoanIdFormValues>({
    resolver: zodResolver(borrowerOtpRequestSchema),
    defaultValues: { loan_id: "" },
  });

  useEffect(() => {
    if (step !== "otp" || (expiresIn <= 0 && resendIn <= 0)) return;
    const timer = setInterval(() => {
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
      setResendIn((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, expiresIn, resendIn]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const exhausted = attempts >= OTP_MAX_ATTEMPTS;

  async function requestCode(loanIdRaw: string, isResend = false) {
    const normalized = loanIdRaw.trim().toUpperCase();
    setFormError(null);
    setOtpError(null);

    if (isResend) setResending(true);
    else setSendStatus("loading");

    try {
      const res = await authApi.requestBorrowerOtp({ loan_id: normalized });
      setActiveLoanId(normalized);
      setOtp("");
      setAttempts(0);
      setDebugOtp(res.debug_otp ?? null);
      setExpiresIn(res.expires_in_seconds || 300);
      setResendIn(RESEND_COOLDOWN_SECONDS);

      if (isResend) {
        toast.success("If this Loan ID is on file, a new code has been sent.");
      } else {
        setSendStatus("idle");
        setStep("otp");
      }
    } catch (err) {
      const apiErr = parseApiError(err);
      setSendStatus("idle");
      setFormError(apiErr);
      if (apiErr.isRateLimited && apiErr.retryAfterSeconds) {
        setRateCooldown(apiErr.retryAfterSeconds);
      }
    } finally {
      setResending(false);
    }
  }

  async function onLoanSubmit(values: LoanIdFormValues) {
    if (rateCooldown > 0) return;
    await requestCode(values.loan_id, false);
  }

  async function verifyCode(codeToVerify: string) {
    const cleaned = codeToVerify.replace(/\D/g, "");
    if (cleaned.length !== OTP_LENGTH) {
      setOtpError(`Enter the ${OTP_LENGTH}-digit code.`);
      return;
    }
    if (verifyingRef.current || exhausted || rateCooldown > 0) return;

    verifyingRef.current = true;
    setOtpError(null);
    setFormError(null);
    setVerifyStatus("loading");

    try {
      const tokens = await authApi.verifyBorrowerOtp({
        loan_id: activeLoanId,
        otp: cleaned,
      });
      await establishSessionFromTokens(tokens);
      setVerifyStatus("success");
      toast.success("Verified. Opening your case portal.");

      redirectTimerRef.current = setTimeout(() => {
        router.replace(useAuthStore.getState().getDefaultRoute());
      }, 360);
    } catch (err) {
      const apiErr = parseApiError(err);
      setVerifyStatus("idle");

      if (apiErr.isRateLimited && apiErr.retryAfterSeconds) {
        setRateCooldown(apiErr.retryAfterSeconds);
        setFormError(apiErr);
        return;
      }

      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);

      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        setOtpError("Too many incorrect codes. Request a new code to continue.");
      } else {
        const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
        setOtpError(
          `${apiErr.message} ${remaining} ${remaining === 1 ? "attempt" : "attempts"} left.`
        );
      }
    } finally {
      verifyingRef.current = false;
    }
  }

  return (
    <GuestGuard>
      <AuthShell
        title={step === "loan" ? "Access your notice" : "Enter verification code"}
        subtitle={
          step === "loan"
            ? "Enter the Loan ID on your notice. We’ll send a one-time 6-digit code to verify it’s you."
            : "If this Loan ID is on file, a 6-digit code has been sent to your registered contact."
        }
        footer={
          <p>
            Staff or claimant?{" "}
            <Link
              href="/login"
              className="font-medium text-ink underline decoration-gold/80 underline-offset-4 transition-colors hover:decoration-gold"
            >
              Sign in here
            </Link>
          </p>
        }
      >
        <div className="space-y-4">
          {formError && (
            <AlertBanner
              variant={formError.isRateLimited ? "warning" : "error"}
              title={
                formError.isRateLimited
                  ? "Please wait a moment"
                  : "Something went wrong"
              }
              message={formError.message}
              requestId={formError.status >= 500 ? formError.requestId : null}
              retryAfterSeconds={rateCooldown > 0 ? rateCooldown : null}
              onCountdownComplete={() => {
                setRateCooldown(0);
                setFormError(null);
              }}
            />
          )}

          <AnimatePresence mode="wait" initial={false}>
            {step === "loan" ? (
              <motion.form
                key="step-loan"
                onSubmit={handleSubmit(onLoanSubmit)}
                noValidate
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.24, ease: EASE_SLEEK }}
                className="space-y-4"
              >
                <Input
                  label="Loan ID"
                  required
                  placeholder="LN-2026-00491"
                  leftIcon={<KeyRound className="h-4 w-4" />}
                  error={errors.loan_id?.message}
                  className="uppercase tracking-[0.02em]"
                  disabled={sendStatus === "loading"}
                  {...register("loan_id", {
                    onChange: (e) => {
                      setValue("loan_id", e.target.value.toUpperCase(), {
                        shouldValidate: false,
                      });
                    },
                  })}
                />

                <div className="pt-1">
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    status={sendStatus}
                    loadingText="Sending code..."
                    disabled={rateCooldown > 0}
                  >
                    <span>Send verification code</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Button>
                </div>
              </motion.form>
            ) : (
              <motion.div
                key="step-otp"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.24, ease: EASE_SLEEK }}
                className="space-y-5"
              >
                {/* Compact Loan ID Reference Row */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-muted">Loan ID</p>
                    <p className="truncate font-mono text-xs font-semibold text-ink">
                      {activeLoanId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("loan");
                      setOtp("");
                      setOtpError(null);
                      setFormError(null);
                      setAttempts(0);
                      setDebugOtp(null);
                    }}
                    className="shrink-0 text-xs font-medium text-gold-hover underline decoration-gold/50 underline-offset-4 transition-colors hover:decoration-gold cursor-pointer"
                  >
                    Change
                  </button>
                </div>

                {/* Shown only in non-production demo mode when backend includes debug_otp */}
                {debugOtp && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-gold/30 bg-gold-soft px-3.5 py-2">
                    <Badge variant="gold" size="sm" dot>
                      Demo code: {debugOtp}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => {
                        setOtp(debugOtp);
                        setOtpError(null);
                      }}
                      className="text-xs font-medium text-gold-hover hover:underline cursor-pointer"
                    >
                      Fill code
                    </button>
                  </div>
                )}

                <OtpInput
                  label="6-digit verification code"
                  value={otp}
                  onChange={(val) => {
                    setOtp(val);
                    if (otpError && !exhausted) setOtpError(null);
                  }}
                  error={otpError}
                  disabled={verifyStatus !== "idle" || exhausted || rateCooldown > 0}
                  onComplete={(code) => {
                    void verifyCode(code);
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="tabular-nums">
                    {expiresIn > 0
                      ? `Expires in ${formatTimer(expiresIn)}`
                      : "Code expired — request a new one."}
                  </span>

                  <button
                    type="button"
                    disabled={resendIn > 0 || resending || rateCooldown > 0}
                    onClick={() => void requestCode(activeLoanId, true)}
                    className="inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-gold-hover disabled:cursor-not-allowed disabled:text-ink-muted/60 cursor-pointer"
                  >
                    <RotateCw
                      className={`h-3 w-3 ${resending ? "animate-spin" : ""}`}
                    />
                    <span className="tabular-nums">
                      {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                    </span>
                  </button>
                </div>

                <Button
                  type="button"
                  size="lg"
                  fullWidth
                  status={verifyStatus}
                  loadingText="Verifying..."
                  successText="Verified"
                  disabled={otp.length !== OTP_LENGTH || exhausted || rateCooldown > 0}
                  onClick={() => void verifyCode(otp)}
                >
                  <span>Verify &amp; open case</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </AuthShell>
    </GuestGuard>
  );
}