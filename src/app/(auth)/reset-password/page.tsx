"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, Lock } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { AuthShell } from "@/components/layout/AuthShell";
import {
  AlertBanner,
  Button,
  Input,
  PasswordStrength,
  type ButtonStatus,
} from "@/components/ui";
import { authApi } from "@/lib/api/auth";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { resetPasswordSchema } from "@/lib/validators";
import { useAuthStore } from "@/stores/authStore";

type ResetFormValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") ?? "";
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [buttonStatus, setButtonStatus] = useState<ButtonStatus>("idle");
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: {
      token: tokenFromUrl,
      new_password: "",
      confirm_password: "",
    },
  });

  useEffect(() => {
    if (tokenFromUrl) {
      setValue("token", tokenFromUrl);
    }
  }, [tokenFromUrl, setValue]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const newPasswordValue = watch("new_password") ?? "";
  const confirmValue = watch("confirm_password") ?? "";
  const passwordsMatch =
    confirmValue.length > 0 && confirmValue === newPasswordValue;

  async function onSubmit(values: ResetFormValues) {
    if (cooldown > 0) return;
    setFormError(null);
    setButtonStatus("loading");

    try {
      await authApi.resetPassword({
        token: values.token.trim(),
        new_password: values.new_password,
      });

      useAuthStore.getState().clearSession();
      setButtonStatus("success");
      toast.success("Password updated. Please sign in.");

      redirectTimerRef.current = setTimeout(() => {
        router.replace("/login?reset=1");
      }, 450);
    } catch (err) {
      const apiErr = parseApiError(err);
      setButtonStatus("idle");
      setFormError(apiErr);

      if (apiErr.isRateLimited && apiErr.retryAfterSeconds) {
        setCooldown(apiErr.retryAfterSeconds);
      }

      const fields = apiErr.fieldErrors;
      if (fields.token) setError("token", { type: "server", message: fields.token });
      if (fields.new_password) {
        setError("new_password", { type: "server", message: fields.new_password });
      }
    }
  }

  const tokenExpiredOrInvalid =
    formError?.code === "INVALID_RESET_TOKEN" ||
    formError?.code === "RESET_TOKEN_EXPIRED";

  return (
    <AuthShell
      size="lg"
      title="Set a new password"
      subtitle="Choose a strong password to secure your IIDRC account."
      backHref="/login"
      backLabel="Sign in"
    >
      <div className="space-y-4">
        {formError && (
          <AlertBanner
            variant={formError.isRateLimited ? "warning" : "error"}
            title={
              tokenExpiredOrInvalid
                ? "Reset link no longer valid"
                : formError.isRateLimited
                  ? "Please wait a moment"
                  : "Could not reset password"
            }
            message={formError.message}
            requestId={formError.status >= 500 ? formError.requestId : null}
            retryAfterSeconds={cooldown > 0 ? cooldown : null}
            onCountdownComplete={() => {
              setCooldown(0);
              setFormError(null);
            }}
            action={
              tokenExpiredOrInvalid ? (
                <Link
                  href="/forgot-password"
                  className="font-medium text-ink underline decoration-gold underline-offset-4"
                >
                  Request a new link
                </Link>
              ) : undefined
            }
          />
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {!tokenFromUrl && (
            <Input
              label="Reset code"
              required
              placeholder="Paste the code from your email"
              leftIcon={<KeyRound className="h-4 w-4" />}
              error={errors.token?.message}
              disabled={buttonStatus !== "idle"}
              {...register("token")}
            />
          )}

          <div className="space-y-2.5">
            <Input
              label="New password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Create a strong password"
              leftIcon={<Lock className="h-4 w-4" />}
              error={errors.new_password?.message}
              disabled={buttonStatus !== "idle"}
              {...register("new_password")}
            />
            <PasswordStrength value={newPasswordValue} />
          </div>

          <Input
            label="Confirm new password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            leftIcon={<Lock className="h-4 w-4" />}
            error={errors.confirm_password?.message}
            hint={passwordsMatch ? "Passwords match." : undefined}
            disabled={buttonStatus !== "idle"}
            {...register("confirm_password")}
          />

          <div className="pt-1">
            <Button
              type="submit"
              size="lg"
              fullWidth
              status={buttonStatus}
              loadingText="Updating password..."
              successText="Password updated"
              disabled={cooldown > 0}
            >
              <span>Save new password</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Button>
          </div>
        </form>
      </div>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          size="lg"
          title="Set a new password"
          subtitle="Choose a strong password to secure your IIDRC account."
        >
          <div className="space-y-4">
            <div className="h-11 rounded-xl bg-[#efece6]" />
            <div className="h-28 rounded-2xl bg-[#efece6]" />
            <div className="h-12 rounded-full bg-[#efece6]" />
          </div>
        </AuthShell>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}