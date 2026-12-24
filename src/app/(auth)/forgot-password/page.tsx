"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, CheckCircle2, Mail } from "lucide-react";
import type { z } from "zod";
import { GuestGuard } from "@/components/auth/GuestGuard";
import { AuthShell } from "@/components/layout/AuthShell";
import {
  AlertBanner,
  Badge,
  Button,
  Checkbox,
  Input,
  type ButtonStatus,
} from "@/components/ui";
import { authApi } from "@/lib/api/auth";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { EASE_SLEEK } from "@/lib/motion";
import { forgotPasswordSchema } from "@/lib/validators";

type ForgotFormValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [showReason, setShowReason] = useState(false);
  const [buttonStatus, setButtonStatus] = useState<ButtonStatus>("idle");
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [debugResetToken, setDebugResetToken] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "", reason: "" },
  });

  async function onSubmit(values: ForgotFormValues) {
    if (cooldown > 0) return;
    setFormError(null);
    setButtonStatus("loading");

    try {
      const res = await authApi.forgotPassword({
        email: values.email.trim(),
        reason: showReason && values.reason?.trim() ? values.reason.trim() : null,
      });
      setButtonStatus("idle");
      setSubmittedMessage(res.message);
      setDebugResetToken(res.debug_reset_token ?? null);
    } catch (err) {
      const apiErr = parseApiError(err);
      setButtonStatus("idle");
      setFormError(apiErr);

      if (apiErr.isRateLimited && apiErr.retryAfterSeconds) {
        setCooldown(apiErr.retryAfterSeconds);
      }

      const fields = apiErr.fieldErrors;
      if (fields.email) {
        setError("email", { type: "server", message: fields.email });
      }
      if (fields.reason) {
        setError("reason", { type: "server", message: fields.reason });
      }
    }
  }

  return (
    <GuestGuard>
      <AuthShell
        title={submittedMessage ? "Check your inbox" : "Reset your password"}
        subtitle={
          submittedMessage
            ? "Your request has been received."
            : "Enter your email or staff ID. We’ll email a reset link — or forward your request to an administrator if you’re on the IIDRC team."
        }
        backHref="/login"
        backLabel="Sign in"
      >
        <AnimatePresence mode="wait" initial={false}>
          {submittedMessage ? (
            <motion.div
              key="forgot-done"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASE_SLEEK }}
              className="space-y-5"
            >
              <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <p className="text-[13px] leading-relaxed text-emerald-950">
                  {submittedMessage}
                </p>
              </div>

              {debugResetToken && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/30 bg-gold-soft px-3.5 py-2.5">
                  <Badge variant="gold" size="sm" dot>
                    Demo reset link ready
                  </Badge>
                  <Link
                    href={`/reset-password?token=${encodeURIComponent(debugResetToken)}`}
                    className="text-xs font-medium text-gold-hover underline decoration-gold/60 underline-offset-4 hover:decoration-gold"
                  >
                    Open reset page
                  </Link>
                </div>
              )}

              <Link href="/login" className="block">
                <Button variant="secondary" size="lg" fullWidth>
                  Back to sign in
                </Button>
              </Link>
            </motion.div>
          ) : (
            <motion.div
              key="forgot-form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_SLEEK }}
              className="space-y-4"
            >
              {formError && (
                <AlertBanner
                  variant={formError.isRateLimited ? "warning" : "error"}
                  title={
                    formError.isRateLimited
                      ? "Please wait a moment"
                      : "Could not send request"
                  }
                  message={formError.message}
                  requestId={formError.status >= 500 ? formError.requestId : null}
                  retryAfterSeconds={cooldown > 0 ? cooldown : null}
                  onCountdownComplete={() => {
                    setCooldown(0);
                    setFormError(null);
                  }}
                />
              )}

              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="space-y-4"
              >
                <Input
                  label="Email or staff ID"
                  required
                  autoComplete="username"
                  placeholder="name@company.com or IIDRC-CM-001"
                  leftIcon={<Mail className="h-4 w-4" />}
                  error={errors.email?.message}
                  disabled={buttonStatus === "loading"}
                  {...register("email")}
                />

                <div className="rounded-2xl border border-border bg-canvas/70 px-3.5 py-3">
                  <Checkbox
                    checked={showReason}
                    onChange={(e) => setShowReason(e.target.checked)}
                    label="I’m an IIDRC staff member"
                    description="Add a short note for the administrator reviewing your request."
                  />

                  <AnimatePresence initial={false}>
                    {showReason && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: EASE_SLEEK }}
                        className="overflow-hidden"
                      >
                        <div className="pt-3">
                          <label
                            htmlFor="forgot-reason"
                            className="mb-1.5 block text-xs font-medium text-ink"
                          >
                            Note for administrator (optional)
                          </label>
                          <textarea
                            id="forgot-reason"
                            rows={3}
                            maxLength={1000}
                            placeholder="Forgot password after returning from leave"
                            className="w-full resize-none rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/55 outline-none transition-all duration-200 hover:border-ink/25 focus:border-gold focus:ring-3 focus:ring-gold/15"
                            {...register("reason")}
                          />
                          {errors.reason?.message && (
                            <p className="pt-1 text-[11px] font-medium text-red-600">
                              {errors.reason.message}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="pt-1">
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    status={buttonStatus}
                    loadingText="Sending..."
                    disabled={cooldown > 0}
                  >
                    <span>Send instructions</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </AuthShell>
    </GuestGuard>
  );
}